import { requireUser } from "@/lib/auth";
import { jsonError, UUID_PATTERN } from "@/lib/api/http";
import { invalid, missingRoadmap, roadmapError } from "@/lib/api/roadmaps";

export async function GET(_request: Request, context: RouteContext<"/api/roadmaps/[id]/progress">) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  const { id } = await context.params;
  if (!UUID_PATTERN.test(id)) return invalid("로드맵 ID 형식이 올바르지 않습니다.");
  const { supabase, userId } = auth;
  const map = await supabase.from("roadmaps").select("id").eq("id", id).eq("user_id", userId).maybeSingle();
  if (map.error) return roadmapError(map.error);
  if (!map.data) return missingRoadmap();

  // 같은 과목을 여러 계획에 넣어도 인정 학점은 학생별 이력에서 한 번만 집계한다.
  const [progress, history] = await Promise.all([
    supabase.from("graduation_progress")
      .select("requirementId:requirement_id, category, trackId:track_id, requiredCredits:required_credits, earned, remaining, satisfied, sourceUrl:source_url")
      .eq("user_id", userId).order("category").order("track_id", { nullsFirst: true }),
    supabase.from("course_history").select("earned_credits").eq("user_id", userId),
  ]);
  if (progress.error || history.error) return jsonError(500, "internal", "이수 현황을 조회하지 못했습니다.");
  const total = progress.data.find((row) => row.category === "total" && row.trackId === null);
  const totalCredits = total?.earned ?? history.data.reduce((sum, row) => sum + Number(row.earned_credits), 0);
  return Response.json({
    roadmapId: id,
    totalCredits,
    requiredCredits: total?.requiredCredits ?? null,
    remainingCredits: total?.remaining ?? null,
    status: total ? "available" : "unknown",
    requirements: progress.data,
  });
}
