import { requireUser } from "@/lib/auth";
import { jsonError } from "@/lib/api/http";
import { invalid } from "@/lib/api/roadmaps";

export async function GET(request: Request) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  const params = new URL(request.url).searchParams;
  const job = params.get("jobId")?.trim();
  const kind = params.get("kind");
  if (kind && !["training", "certificate", "campus"].includes(kind)) {
    return invalid("비교과 유형은 training, certificate, campus 중 하나여야 합니다.");
  }
  let query = auth.supabase.from("extracurriculars")
    .select("id, title, kind, period, link, source").order("title").order("id");
  if (kind) query = query.eq("kind", kind);
  if (job) query = query.contains("job_ids", [job]);
  const { data, error } = await query;
  if (error) return jsonError(500, "internal", "비교과 목록을 불러오지 못했습니다.");
  return Response.json({ items: data });
}
