// GET /api/courses/{id}
// 과목 상세: 기본 정보, 이수구분(내 학번·트랙 기준), 트랙, 대상 학년, 선수과목, 개요, 주차별 계획(강의계획서 청크), 강의계획서 PDF 링크.
import type { NextRequest } from "next/server";
import { COURSE_ID_PATTERN, jsonError, stripChunkPrefix, weekTopic } from "@/lib/api/http";
import { requireUser } from "@/lib/auth";
import { categoryFields } from "@/lib/categories";
import { getSupabaseAdmin, isSupabaseAdminConfigured } from "@/lib/supabase/admin";
import { courseTrack } from "@/lib/tracks";

type Offering = { term: string; confirmed: boolean };

const PDF_BUCKET = "course-pdfs";

export async function GET(_request: NextRequest, ctx: RouteContext<"/api/courses/[id]">) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;

  const { id } = await ctx.params;
  if (!COURSE_ID_PATTERN.test(id)) {
    return jsonError(404, "not_found", "과목을 찾을 수 없습니다.");
  }

  if (!isSupabaseAdminConfigured()) {
    return jsonError(
      503,
      "upstream_unavailable",
      "과목 정보 연결이 아직 준비되지 않았습니다.",
    );
  }
  const db = getSupabaseAdmin();
  const [courseRes, chunkRes, pdfRes, prereqRes, profileRes] = await Promise.all([
    db
      .from("courses")
      .select("id, name, credits, offerings, overview, skills, keywords, target_grade, prerequisite_note, track_rules")
      .eq("id", id)
      .maybeSingle(),
    db
      .from("course_embeddings")
      .select("week, content, source_title")
      .eq("course_id", id)
      .not("week", "is", null)
      .order("week"),
    db.from("course_pdf").select("path, filename, source_title").eq("course_id", id).limit(1).maybeSingle(),
    db.from("course_prerequisites").select("kind, prerequisite:courses!prerequisite_id(id, name)").eq("course_id", id),
    auth.supabase.from("profiles").select("admission_year, track_ids").eq("user_id", auth.userId).maybeSingle(),
  ]);

  if (courseRes.error || chunkRes.error) {
    console.error(
      "[courses/id] query failed:",
      courseRes.error?.code ?? chunkRes.error?.code,
    );
    return jsonError(500, "internal", "과목 정보를 불러오지 못했습니다.");
  }
  const c = courseRes.data;
  if (!c) return jsonError(404, "not_found", "과목을 찾을 수 없습니다.");

  // PDF는 부가 정보라, 조회에 실패해도 과목 상세는 그대로 돌려준다.
  if (pdfRes.error) console.error("[courses/id] course_pdf query failed:", pdfRes.error.code);
  const pdfRow = pdfRes.error ? null : pdfRes.data;
  if (prereqRes.error) console.error("[courses/id] prerequisites query failed:", prereqRes.error.code);
  const prerequisites = (prereqRes.data ?? []).flatMap((p) => {
    const pre = p.prerequisite as unknown as { id: string; name: string } | null;
    return pre ? [{ id: pre.id, name: pre.name, kind: p.kind as "required" | "recommended" }] : [];
  });
  const pdf = pdfRow
    ? {
        title: pdfRow.source_title,
        url: db.storage.from(PDF_BUCKET).getPublicUrl(pdfRow.path + pdfRow.filename).data.publicUrl,
      }
    : null;

  return Response.json({
    id: c.id,
    name: c.name,
    credits: Number(c.credits),
    offerings: (c.offerings as Offering[]).map((o) => ({
      term: o.term,
      confirmed: o.confirmed,
    })),
    overview: c.overview,
    skills: c.skills,
    keywords: c.keywords,
    track: courseTrack(c.id),
    // 이수구분: creditCategory(major_required 등), creditCategoryName(전공필수 등), creditTrack. 판단 불가면 null
    ...categoryFields(c.track_rules, {
      admissionYear: profileRes.data?.admission_year as number | null | undefined,
      trackIds: profileRes.data?.track_ids as string[] | null | undefined,
    }),
    // 강의계획서의 대상 학년(1~4), 전학년이면 null
    targetGrade: c.target_grade,
    // 선수과목: DB에 있는 과목만 연결(kind: required 필수 / recommended 권장), note 는 계획서 원문
    prerequisites,
    prerequisiteNote: c.prerequisite_note,
    sourceTitle: chunkRes.data[0]?.source_title ?? null,
    pdf,
    // 주차별 계획: topic 은 그 주 수업 주제(원문 첫 항목), 없으면 null. content 는 원문 전체
    weeklyPlan: chunkRes.data.map((w) => ({
      week: w.week as number,
      topic: weekTopic(w.content, w.week as number),
      content: stripChunkPrefix(w.content, w.week as number),
    })),
  });
}
