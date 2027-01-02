// GET /api/me/career-context  이전에 입력한 관심사와 수강 이력(요청서 2절, 학년이 올라 다시 추천받을 때 재사용)
// 응답: { interests: [{ id, text, trackId, createdAt }], courses: [{ id, name, term, status }] }
//   - interests: 트랙·직무 추천(POST /api/tracks/recommend, /api/jobs/recommend)을 받을 때 입력한 관심사(최근 순, 최대 20개).
//     trackId 는 그때 추천받은 첫 트랙으로, 내 소속 트랙(profile.trackIds)과 별개다.
//   - courses: 이수 완료(done, 인정 기록 course_history)와 수강 중(in_progress, 내 로드맵 항목) 과목. 계획(planned)은 넣지 않는다.
//     같은 과목이 둘 다 있으면 이수 완료를 쓴다. 학기순.
// DELETE /api/me/career-context?interestId=  관심사 기록 하나 지우기
import { jsonError, UUID_PATTERN } from "@/lib/api/http";
import { invalid } from "@/lib/api/roadmaps";
import { requireUser } from "@/lib/auth";

export async function GET() {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  const db = auth.supabase;
  const [interestRes, historyRes, todoRes] = await Promise.all([
    db.from("career_interests").select("id, text, trackId:track_id, createdAt:created_at")
      .eq("user_id", auth.userId).order("created_at", { ascending: false }).limit(20),
    db.from("course_history").select("course_id, term, course:courses(name)").eq("user_id", auth.userId),
    db.from("todos").select("course_id, term, course:courses(name)")
      .eq("user_id", auth.userId).eq("type", "course").eq("status", "in_progress"),
  ]);
  const failed = interestRes.error ?? historyRes.error ?? todoRes.error;
  if (failed) {
    console.error("[me/career-context] query failed:", failed.code);
    return jsonError(500, "internal", "관심사와 수강 이력을 불러오지 못했습니다.");
  }
  type Row = { course_id: string; term: string; course: { name: string } | null };
  const courses = new Map<string, { id: string; name: string | null; term: string; status: "done" | "in_progress" }>();
  for (const r of todoRes.data as unknown as Row[]) {
    courses.set(r.course_id, { id: r.course_id, name: r.course?.name ?? null, term: r.term, status: "in_progress" });
  }
  for (const r of historyRes.data as unknown as Row[]) {
    courses.set(r.course_id, { id: r.course_id, name: r.course?.name ?? null, term: r.term, status: "done" });
  }
  return Response.json({
    interests: interestRes.data,
    courses: [...courses.values()].sort((a, b) => a.term.localeCompare(b.term) || a.id.localeCompare(b.id)),
  });
}

export async function DELETE(request: Request) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  const id = new URL(request.url).searchParams.get("interestId") ?? "";
  if (!UUID_PATTERN.test(id)) return invalid("interestId 를 확인해 주세요.");
  const { data, error } = await auth.supabase.from("career_interests").delete()
    .eq("id", id).eq("user_id", auth.userId).select("id").maybeSingle();
  if (error) {
    console.error("[me/career-context] delete failed:", error.code);
    return jsonError(500, "internal", "관심사를 지우지 못했습니다.");
  }
  if (!data) return jsonError(404, "not_found", "관심사를 찾을 수 없습니다.");
  return new Response(null, { status: 204 });
}
