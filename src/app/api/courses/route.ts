// GET /api/courses?q=&term=&creditCategory=&page=&pageSize=
// 과목 검색. q 는 과목명·개요에서 찾고, term 은 개설 학기(예: 2026-1)로 거른다.
// creditCategory(major_required | major_elective | general | other)는 내 학번·트랙 기준 이수구분으로 거른다
// (화면 03 졸업요건 필터, 이전 이름 category 도 받는다).
// 응답 과목마다 creditCategory·creditCategoryName(전공필수 등)·creditTrack 을 준다. 판단할 수 없으면 null.
import type { NextRequest } from "next/server";
import { jsonError, TERM_PATTERN } from "@/lib/api/http";
import { requireUser } from "@/lib/auth";
import {
  getSupabaseAdmin,
  isSupabaseAdminConfigured,
} from "@/lib/supabase/admin";
import { categoryFields, isCreditCategory, resolveCategory, type Student } from "@/lib/categories";
import { courseIdsOfferedIn, offeringStatus, type Offering } from "@/lib/terms";
import { courseTrack } from "@/lib/tracks";

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 50;

function toPositiveInt(raw: string | null, fallback: number): number | null {
  if (raw === null || raw === "") return fallback;
  if (!/^\d+$/.test(raw)) return null;
  const n = Number(raw);
  return Number.isSafeInteger(n) && n >= 1 ? n : null;
}

export async function GET(request: NextRequest) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;

  const params = request.nextUrl.searchParams;
  // PostgREST 필터 문법을 깨는 문자 제거
  const q = (params.get("q") ?? "")
    .replace(/[%_\\"(),*]/g, " ")
    .trim()
    .slice(0, 50);
  const term = params.get("term");
  const category = params.get("creditCategory") || params.get("category") || null;
  const page = toPositiveInt(params.get("page"), 1);
  const pageSize = toPositiveInt(params.get("pageSize"), DEFAULT_PAGE_SIZE);

  if (term !== null && term !== "" && !TERM_PATTERN.test(term)) {
    return jsonError(422, "invalid_input", "term 은 2027-1 형식이어야 합니다.");
  }
  if (category !== null && !isCreditCategory(category)) {
    return jsonError(422, "invalid_input", "creditCategory 는 major_required, major_elective, general, other 중 하나여야 합니다.");
  }
  if (page === null || pageSize === null || pageSize > MAX_PAGE_SIZE) {
    return jsonError(
      422,
      "invalid_input",
      `page 는 1 이상, pageSize 는 1~${MAX_PAGE_SIZE} 이어야 합니다.`,
    );
  }

  if (!isSupabaseAdminConfigured()) {
    return jsonError(
      503,
      "upstream_unavailable",
      "과목 정보 연결이 아직 준비되지 않았습니다.",
    );
  }
  const db = getSupabaseAdmin();
  const { data: profile } = await auth.supabase
    .from("profiles")
    .select("admission_year, track_ids")
    .eq("user_id", auth.userId)
    .maybeSingle();
  const student: Student = {
    admissionYear: profile?.admission_year as number | null | undefined,
    trackIds: profile?.track_ids as string[] | null | undefined,
  };

  let query = db
    .from("courses")
    .select("id, name, credits, offerings, target_grade, track_rules", { count: "exact" })
    .order("id")
    .range((page - 1) * pageSize, page * pageSize - 1);
  if (q) query = query.or(`name.ilike."%${q}%",overview.ilike."%${q}%"`);
  if (term) {
    // 같은 학기(1/2학기) 자료가 있으면 그 학기에 개설되는 것으로 본다
    const offered = await courseIdsOfferedIn(db, term);
    if ("error" in offered) {
      console.error("[courses] offering lookup failed:", offered.error);
      return jsonError(500, "internal", "과목 검색에 실패했습니다.");
    }
    query = query.in("id", offered.ids);
  }
  if (category) {
    const { data: all, error: ruleError } = await db.from("courses").select("id, track_rules");
    if (ruleError) {
      console.error("[courses] category lookup failed:", ruleError.code);
      return jsonError(500, "internal", "과목 검색에 실패했습니다.");
    }
    query = query.in(
      "id",
      all.filter((c) => resolveCategory(c.track_rules, student)?.category === category).map((c) => c.id as string),
    );
  }

  const { data, count, error } = await query;
  if (error) {
    console.error("[courses] search failed:", error.code);
    return jsonError(500, "internal", "과목 검색에 실패했습니다.");
  }

  return Response.json({
    items: data.map((c) => ({
      id: c.id,
      name: c.name,
      credits: Number(c.credits),
      // 트랙 전용 과목이면 { id, name }, 공통 과목이면 null
      track: courseTrack(c.id),
      targetGrade: c.target_grade,
      ...categoryFields(c.track_rules, student),
      offerings: (c.offerings as Offering[]).map((o) => ({ term: o.term, confirmed: o.confirmed })),
      // term 을 지정한 경우: listed(자료에 그 학기 있음) / expected(같은 학기 기준 예상)
      ...(term
        ? { offering: offeringStatus(c.offerings as Offering[], term) }
        : {}),
    })),
    total: count ?? 0,
    page,
    pageSize,
  });
}
