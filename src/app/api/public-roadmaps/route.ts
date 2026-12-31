import { requireUser } from "@/lib/auth";
import { invalid, roadmapError } from "@/lib/api/roadmaps";

export async function GET(request: Request) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  const params = new URL(request.url).searchParams;
  const job = params.get("jobId")?.trim();
  const major = params.get("major")?.trim();
  const page = Number(params.get("page") ?? 1);
  const pageSize = Number(params.get("pageSize") ?? 20);
  if (!Number.isSafeInteger(page * pageSize) || !Number.isInteger(page) || page < 1 ||
      !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 50) {
    return invalid("page는 1 이상, pageSize는 1~50 사이의 정수여야 합니다.");
  }

  let query = auth.supabase.from("public_roadmaps")
    .select("id, title, majorId:major_id, jobId:job_id", { count: "exact" })
    .order("id").range((page - 1) * pageSize, page * pageSize - 1);
  if (job) query = query.eq("job_id", job);
  if (major) query = query.eq("major_id", major);
  const { data, count, error } = await query;
  if (error) return roadmapError(error);
  return Response.json({ items: data, total: count, page, pageSize });
}
