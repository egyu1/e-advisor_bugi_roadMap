// POST /api/courses/recommend
// 직무(jobId) 또는 목표 문장(jobText)으로 강의계획서 벡터 검색을 해서 과목과 근거를 돌려준다.
//
// 1차 버전: AI 추천 이유 생성 없이 검색 결과와 근거만 반환한다(fallback=true, reason=null).
// TODO(미정): 호출 횟수 제한(429), Gemini 로 추천 이유 생성.
import {
  COURSE_ID_PATTERN,
  jsonError,
  stripChunkPrefix,
  TERM_PATTERN,
} from "@/lib/api/http";
import { requireUser } from "@/lib/auth";
import { embedQuery, EMBED_MODEL, GeminiError } from "@/lib/gemini";
import {
  getSupabaseAdmin,
  isSupabaseAdminConfigured,
} from "@/lib/supabase/admin";
import { courseIdsOfferedIn } from "@/lib/terms";

const DEFAULT_TOP_K = 5;
const MAX_TOP_K = 20;
const MAX_JOB_TEXT = 500;
const MAX_EXCLUDES = 200;

type Body = {
  jobId?: unknown;
  jobText?: unknown;
  term?: unknown;
  excludeCourseIds?: unknown;
  topK?: unknown;
};

type MatchRow = {
  course_id: string;
  chunk_id: string;
  score: number;
  source_title: string;
  week: number | null;
  excerpt: string;
};

export async function POST(request: Request) {
  // 로그인 사용자만 호출 가능(Gemini 사용량 보호). 호출 횟수 제한은 아직 없음.
  const auth = await requireUser();
  if (auth instanceof Response) return auth;

  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return jsonError(
      422,
      "invalid_input",
      "요청 본문이 올바른 JSON 이 아닙니다.",
    );
  }
  if (typeof body !== "object" || body === null) {
    return jsonError(422, "invalid_input", "요청 본문이 올바르지 않습니다.");
  }

  const jobText = typeof body.jobText === "string" ? body.jobText.trim() : "";
  const jobId = typeof body.jobId === "string" ? body.jobId.trim() : "";
  if (!jobText && !jobId) {
    return jsonError(
      422,
      "invalid_input",
      "jobId 또는 jobText 중 하나가 필요합니다.",
    );
  }
  if (jobText.length > MAX_JOB_TEXT) {
    return jsonError(
      422,
      "invalid_input",
      `jobText 는 ${MAX_JOB_TEXT}자 이하여야 합니다.`,
    );
  }

  const term = body.term;
  if (
    term !== undefined &&
    (typeof term !== "string" || !TERM_PATTERN.test(term))
  ) {
    return jsonError(422, "invalid_input", "term 은 2027-1 형식이어야 합니다.");
  }

  const topK = body.topK ?? DEFAULT_TOP_K;
  if (
    !Number.isInteger(topK) ||
    (topK as number) < 1 ||
    (topK as number) > MAX_TOP_K
  ) {
    return jsonError(
      422,
      "invalid_input",
      `topK 는 1~${MAX_TOP_K} 사이 정수여야 합니다.`,
    );
  }

  const excludes = body.excludeCourseIds ?? [];
  if (
    !Array.isArray(excludes) ||
    excludes.length > MAX_EXCLUDES ||
    !excludes.every((x) => typeof x === "string" && COURSE_ID_PATTERN.test(x))
  ) {
    return jsonError(
      422,
      "invalid_input",
      "excludeCourseIds 는 과목 코드 문자열 배열이어야 합니다.",
    );
  }

  if (!isSupabaseAdminConfigured()) {
    return jsonError(
      503,
      "upstream_unavailable",
      "과목 추천 연결이 아직 준비되지 않았습니다.",
    );
  }
  const db = getSupabaseAdmin();

  // 검색 질의 문장: 직접 입력한 문장이 있으면 우선, 없으면 직무 이름과 설명
  let queryText = jobText;
  if (!queryText) {
    const { data: job, error } = await db
      .from("jobs")
      .select("*")
      .eq("id", jobId)
      .maybeSingle();
    if (error) {
      console.error("[recommend] job lookup failed:", error.code);
      return jsonError(500, "internal", "직무 정보를 불러오지 못했습니다.");
    }
    if (!job)
      return jsonError(422, "invalid_input", "존재하지 않는 jobId 입니다.");
    queryText = [job.name, job.description]
      .filter((s) => typeof s === "string" && s.trim())
      .join("\n");
  }

  // 후보 과목 제한: 학기 개설 여부, 제외 목록
  let allowedIds: string[] | null = null;
  if (term || excludes.length > 0) {
    let candidateIds: string[];
    if (term) {
      // 같은 학기(1/2학기) 자료가 있으면 그 학기에 개설되는 것으로 본다
      const offered = await courseIdsOfferedIn(db, term as string);
      if ("error" in offered) {
        console.error("[recommend] candidate lookup failed:", offered.error);
        return jsonError(500, "internal", "후보 과목을 불러오지 못했습니다.");
      }
      candidateIds = offered.ids;
    } else {
      const { data, error } = await db.from("courses").select("id");
      if (error) {
        console.error("[recommend] candidate lookup failed:", error.code);
        return jsonError(500, "internal", "후보 과목을 불러오지 못했습니다.");
      }
      candidateIds = data.map((r) => r.id as string);
    }
    const excluded = new Set(excludes as string[]);
    allowedIds = candidateIds.filter((id) => !excluded.has(id));
    if (allowedIds.length === 0) {
      return Response.json({ recommendations: [], fallback: true });
    }
  }

  let vector: number[];
  try {
    vector = await embedQuery(queryText);
  } catch (e) {
    console.error(
      "[recommend] embedding failed:",
      e instanceof GeminiError ? e.message : "unknown",
    );
    return jsonError(
      503,
      "upstream_unavailable",
      "추천 서비스가 잠시 응답하지 않습니다. 잠시 후 다시 시도해 주세요.",
    );
  }

  const { data: matches, error: matchError } = await db.rpc("match_courses", {
    q: JSON.stringify(vector),
    model_name: EMBED_MODEL,
    allowed_ids: allowedIds,
    k: topK,
  });
  if (matchError) {
    console.error("[recommend] match_courses failed:", matchError.code);
    return jsonError(500, "internal", "과목 검색에 실패했습니다.");
  }

  const rows = (matches ?? []) as MatchRow[];
  const { data: courses, error: courseError } = await db
    .from("courses")
    .select("id, name, credits")
    .in(
      "id",
      rows.map((r) => r.course_id),
    );
  if (courseError) {
    console.error("[recommend] course lookup failed:", courseError.code);
    return jsonError(500, "internal", "과목 정보를 불러오지 못했습니다.");
  }
  const byId = new Map(courses.map((c) => [c.id as string, c]));

  return Response.json({
    recommendations: rows.map((r) => ({
      courseId: r.course_id,
      name: byId.get(r.course_id)?.name ?? null,
      credits: byId.has(r.course_id)
        ? Number(byId.get(r.course_id)!.credits)
        : null,
      score: Math.round(r.score * 1000) / 1000,
      reason: null,
      evidence: [stripChunkPrefix(r.excerpt, r.week)],
      evidenceSource: { title: r.source_title, week: r.week },
    })),
    fallback: true,
  });
}
