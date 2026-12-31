import { requireUser } from "@/lib/auth";
import { jsonError } from "@/lib/api/http";
import { invalid } from "@/lib/api/roadmaps";

export async function GET(request: Request) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  const query = new URL(request.url).searchParams.get("query")?.trim() ?? "";
  if (query.length > 100) return invalid("직무명은 100자 이내로 입력해 주세요.");

  let jobs = auth.supabase.from("jobs").select("id, name, description, skills").order("name").order("id");
  if (query) jobs = jobs.ilike("name", `%${query.replace(/[\\%_]/g, "\\$&")}%`);
  const { data, error } = await jobs;
  if (error) return jsonError(500, "internal", "직무를 불러오지 못했습니다.");
  return Response.json({ items: data });
}
