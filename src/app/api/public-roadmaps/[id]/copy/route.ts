import { requireUser } from "@/lib/auth";
import { UUID_PATTERN } from "@/lib/api/http";
import { invalid, missingRoadmap, nonEmpty, readBody, roadmapError } from "@/lib/api/roadmaps";

export async function POST(request: Request, context: RouteContext<"/api/public-roadmaps/[id]/copy">) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  const { id } = await context.params;
  if (!UUID_PATTERN.test(id)) return invalid("로드맵 ID 형식이 올바르지 않습니다.");
  const body = request.body ? await readBody(request) : {};
  if (!body) return invalid("JSON 객체를 보내 주세요.");
  const job = body.targetJobId;
  if (job !== undefined && !nonEmpty(job)) return invalid("목표 직무 ID를 확인해 주세요.");

  const { data, error } = await auth.supabase.rpc("copy_public_roadmap", {
    source_id: id,
    target_job: job?.trim() ?? null,
  });
  if (error?.code === "P0002") return missingRoadmap();
  if (error?.code === "23502") return invalid("직무가 비공개입니다. targetJobId를 지정해 주세요.");
  if (error) return roadmapError(error);
  return Response.json({ roadmapId: data }, { status: 201 });
}
