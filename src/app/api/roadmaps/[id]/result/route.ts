// GET /api/roadmaps/{id}/result  학기별 결과(이수 현황, 화면 07)
//   학기마다 학점 상한, 계획 학점, 완료 학점(교과목), 계획/완료 과목 수, 완료 항목 수 + 합계
//   DB 뷰 term_results 를 사용한다(직접 입력 항목은 학점에서 제외, 완료 항목 수에는 포함).
import { jsonError, UUID_PATTERN } from "@/lib/api/http";
import { invalid, missingRoadmap } from "@/lib/api/roadmaps";
import { requireUser } from "@/lib/auth";

type Row = {
  term: string;
  credit_limit: number | string;
  planned_credits: number | string;
  completed_credits: number | string;
  planned_courses: number;
  completed_courses: number;
  completed_items: number;
};

export async function GET(_request: Request, context: RouteContext<"/api/roadmaps/[id]/result">) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  const { id } = await context.params;
  if (!UUID_PATTERN.test(id)) return invalid("로드맵 ID 형식이 올바르지 않습니다.");

  const { data, error } = await auth.supabase
    .from("term_results")
    .select("term, credit_limit, planned_credits, completed_credits, planned_courses, completed_courses, completed_items")
    .eq("roadmap_id", id);
  if (error) {
    console.error("[roadmaps/result] query failed:", error.code);
    return jsonError(500, "internal", "학기 결과를 불러오지 못했습니다.");
  }
  if (!data.length) return missingRoadmap();

  const terms = (data as Row[])
    .sort((a, b) => a.term.localeCompare(b.term))
    .map((r) => ({
      term: r.term,
      creditLimit: Number(r.credit_limit),
      plannedCredits: Number(r.planned_credits),
      completedCredits: Number(r.completed_credits),
      plannedCourses: r.planned_courses,
      completedCourses: r.completed_courses,
      completedItems: r.completed_items,
    }));
  const total = terms.reduce(
    (s, t) => ({ plannedCredits: s.plannedCredits + t.plannedCredits, completedCredits: s.completedCredits + t.completedCredits }),
    { plannedCredits: 0, completedCredits: 0 },
  );
  return Response.json({ roadmapId: id, terms, total });
}
