import { requireUser } from "@/lib/auth";
import { UUID_PATTERN } from "@/lib/api/http";
import { invalid, missingRoadmap, roadmapError } from "@/lib/api/roadmaps";

export async function GET(_request: Request, context: RouteContext<"/api/public-roadmaps/[id]">) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  const { id } = await context.params;
  if (!UUID_PATTERN.test(id)) return invalid("로드맵 ID 형식이 올바르지 않습니다.");
  const { data, error } = await auth.supabase.from("public_roadmaps")
    .select("id, title, majorId:major_id, jobId:job_id, terms")
    .eq("id", id).maybeSingle();
  if (error) return roadmapError(error);
  return data ? Response.json(data) : missingRoadmap();
}
