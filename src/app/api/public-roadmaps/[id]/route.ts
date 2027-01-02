// GET /api/public-roadmaps/{id}  공개된 선배 로드맵 상세(화면 05 오른쪽 미리보기).
// 공개 범위는 DB 뷰 public_roadmaps 가 정한다(작성자가 켠 항목만, 비공개로 바꾸면 404).
// 응답: { id, title, majorId, jobId, jobName, authorAlias, description, terms: [{ term, order, grade, creditLimit, memo, items, courses, activities }] }
//   - order: 학기 순서(1부터), grade: 그 학기의 작성자 학년(1~4, 알 수 없으면 null). 입학 연도 자체는 주지 않는다.
//   - items: DB 뷰 원본 [{ courseId, activityId }] (이전 형식 호환)
//   - courses: [{ courseId, name, credits }], activities: [{ activityId, title }] (이름을 붙인 목록)
//   - title·jobId 는 "직무·제목 공개"를 끈 로드맵이면 null, memo 는 "학기 메모 공개"를 끄면 null.
// 작성자 이름·입학 연도·이수 상태·학점 이력·포트폴리오는 주지 않는다.
import { gradeAtTerm } from "@/lib/terms";
import { requireUser } from "@/lib/auth";
import { UUID_PATTERN } from "@/lib/api/http";
import { invalid, missingRoadmap, roadmapError } from "@/lib/api/roadmaps";
import { getSupabaseAdmin, isSupabaseAdminConfigured } from "@/lib/supabase/admin";

type Item = { courseId: string | null; activityId: string | null };
type Term = { term: string; creditLimit: number; memo: string | null; items: Item[] };

type Author = { admission_year: number | null; current_grade: number | null };

async function loadAuthor(roadmapId: string): Promise<Author | null> {
  if (!isSupabaseAdminConfigured()) return null;
  const admin = getSupabaseAdmin();
  const { data: owner } = await admin.from("roadmaps").select("user_id").eq("id", roadmapId).maybeSingle();
  if (!owner) return null;
  const { data, error } = await admin.from("profiles").select("admission_year, current_grade").eq("user_id", owner.user_id).maybeSingle();
  if (error) console.error("[public-roadmaps/id] author lookup failed:", error.code);
  return (data as Author | null) ?? null;
}

export async function GET(_request: Request, context: RouteContext<"/api/public-roadmaps/[id]">) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  const { id } = await context.params;
  if (!UUID_PATTERN.test(id)) return invalid("로드맵 ID 형식이 올바르지 않습니다.");
  const { data, error } = await auth.supabase.from("public_roadmaps")
    .select("id, title, majorId:major_id, jobId:job_id, authorAlias:author_alias, description, terms")
    .eq("id", id).maybeSingle();
  if (error) return roadmapError(error);
  if (!data) return missingRoadmap();

  const terms = ((data.terms ?? []) as Term[]).slice().sort((a, b) => a.term.localeCompare(b.term));
  const items = terms.flatMap((t) => t.items ?? []);
  const courseIds = [...new Set(items.map((i) => i.courseId).filter((v): v is string => !!v))];
  const activityIds = [...new Set(items.map((i) => i.activityId).filter((v): v is string => !!v))];

  // 과목·비교과·직무 이름은 공개 정보다. 조회에 실패하면 이름 없이 돌려준다.
  const db = isSupabaseAdminConfigured() ? getSupabaseAdmin() : auth.supabase;
  // 학년 계산용 작성자 학적(서버에서만 읽고 입학 연도는 응답에 넣지 않는다)
  const authorProfile = await loadAuthor(id);
  const [courseRes, activityRes, jobRes] = await Promise.all([
    courseIds.length ? db.from("courses").select("id, name, credits").in("id", courseIds) : null,
    activityIds.length ? auth.supabase.from("extracurriculars").select("id, title").in("id", activityIds) : null,
    data.jobId ? auth.supabase.from("jobs").select("name").eq("id", data.jobId).maybeSingle() : null,
  ]);
  if (courseRes?.error) console.error("[public-roadmaps/id] course lookup failed:", courseRes.error.code);
  if (activityRes?.error) console.error("[public-roadmaps/id] activity lookup failed:", activityRes.error.code);
  const courses = new Map((courseRes?.data ?? []).map((c) => [c.id as string, c]));
  const activities = new Map((activityRes?.data ?? []).map((a) => [a.id as string, a.title as string]));

  return Response.json({
    ...data,
    jobName: (jobRes?.data?.name as string | undefined) ?? null,
    terms: terms.map((t, index) => ({
      term: t.term,
      order: index + 1,
      grade: authorProfile
        ? gradeAtTerm(t.term, { currentGrade: authorProfile.current_grade, admissionYear: authorProfile.admission_year })
        : null,
      creditLimit: t.creditLimit,
      memo: t.memo ?? null,
      items: t.items ?? [],
      courses: (t.items ?? []).filter((i) => i.courseId).map((i) => ({
        courseId: i.courseId,
        name: (courses.get(i.courseId!)?.name as string | undefined) ?? null,
        credits: courses.has(i.courseId!) ? Number(courses.get(i.courseId!)!.credits) : null,
      })),
      activities: (t.items ?? []).filter((i) => i.activityId).map((i) => ({
        activityId: i.activityId,
        title: activities.get(i.activityId!) ?? null,
      })),
    })),
  });
}
