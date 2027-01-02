// GET /api/me/completed-courses
// 내가 이수 완료한 교과목과 학습 내용(포트폴리오 9-7 "완료 과목", 9-10 "완료 교과와 학습 내용").
// 이수 기록(course_history, 본인 것만 RLS)에 과목 정보와 강의계획서 요약을 붙여 돌려준다.
// 응답: { items: [{ courseId, name, term, credits, category, categoryName, trackId, overview, weeklyTopics }],
//         totalCredits }
//   - credits: 인정받은 학점, category: 인정받은 이수구분(완료 처리 때 정해진 값)
//   - weeklyTopics: 강의계획서 주차별 내용(주차당 100자 이내, 최대 15개). 자료가 없으면 빈 배열.
// 정렬: 이수 학기 순, 같은 학기 안에서는 과목 코드 순.
import { jsonError, stripChunkPrefix } from "@/lib/api/http";
import { requireUser } from "@/lib/auth";
import { CATEGORY_NAMES, isCreditCategory } from "@/lib/categories";
import { getSupabaseAdmin, isSupabaseAdminConfigured } from "@/lib/supabase/admin";

const MAX_TOPIC = 100;
const MAX_WEEKS = 15;

export async function GET() {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;

  const { data: history, error } = await auth.supabase
    .from("course_history")
    .select("courseId:course_id, term, trackId:track_id, category, credits:earned_credits")
    .eq("user_id", auth.userId)
    .order("term")
    .order("course_id");
  if (error) {
    console.error("[me/completed-courses] history failed:", error.code);
    return jsonError(500, "internal", "이수 기록을 불러오지 못했습니다.");
  }
  if (!history.length) return Response.json({ items: [], totalCredits: 0 });
  if (!isSupabaseAdminConfigured()) {
    return jsonError(503, "upstream_unavailable", "과목 정보 연결이 아직 준비되지 않았습니다.");
  }

  const ids = history.map((h) => h.courseId as string);
  const db = getSupabaseAdmin();
  const [courseRes, chunkRes] = await Promise.all([
    db.from("courses").select("id, name, overview").in("id", ids),
    db.from("course_embeddings").select("course_id, week, content").in("course_id", ids)
      .not("week", "is", null).order("course_id").order("week"),
  ]);
  if (courseRes.error || chunkRes.error) {
    console.error("[me/completed-courses] course lookup failed:", courseRes.error?.code ?? chunkRes.error?.code);
    return jsonError(500, "internal", "과목 정보를 불러오지 못했습니다.");
  }
  const courses = new Map(courseRes.data.map((c) => [c.id as string, c]));
  const weeks = new Map<string, { week: number; topic: string }[]>();
  for (const chunk of chunkRes.data) {
    const list = weeks.get(chunk.course_id as string) ?? [];
    if (list.length >= MAX_WEEKS || list.some((w) => w.week === chunk.week)) continue;
    const text = stripChunkPrefix(chunk.content as string, chunk.week as number).replace(/\s+/g, " ").trim();
    list.push({ week: chunk.week as number, topic: text.length > MAX_TOPIC ? `${text.slice(0, MAX_TOPIC - 1)}…` : text });
    weeks.set(chunk.course_id as string, list);
  }

  const items = history.map((h) => {
    const course = courses.get(h.courseId as string);
    const category = isCreditCategory(h.category) ? h.category : null;
    return {
      courseId: h.courseId,
      name: (course?.name as string | undefined) ?? null,
      term: h.term,
      credits: Number(h.credits),
      category,
      categoryName: category ? CATEGORY_NAMES[category] : null,
      trackId: h.trackId,
      overview: (course?.overview as string | null | undefined) ?? null,
      weeklyTopics: weeks.get(h.courseId as string) ?? [],
    };
  });
  const totalCredits = items.reduce((sum, item) => sum + item.credits, 0);
  return Response.json({ items, totalCredits });
}
