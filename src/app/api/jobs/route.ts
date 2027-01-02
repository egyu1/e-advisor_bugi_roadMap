// GET /api/jobs?query=  직무 목록·검색: { items: [{ id, name, description, skills }] }
// query 는 직무명·설명에서 부분 일치로, 역량(skills)에서는 정확히 같은 항목으로 찾는다.
// 직무명에 들어간 직무를 먼저, 그다음 설명·역량에서 찾은 직무를 이름순으로 돌려준다.
import { requireUser } from "@/lib/auth";
import { jsonError } from "@/lib/api/http";
import { invalid } from "@/lib/api/roadmaps";

export async function GET(request: Request) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  const raw = new URL(request.url).searchParams.get("query")?.trim() ?? "";
  if (raw.length > 100) return invalid("검색어는 100자 이내로 입력해 주세요.");
  // PostgREST 필터 문법을 깨는 문자 제거
  const query = raw.replace(/[%_\\"(),*{}]/g, " ").trim();

  let jobs = auth.supabase.from("jobs").select("id, name, description, skills").order("name").order("id");
  if (query) jobs = jobs.or(`name.ilike."%${query}%",description.ilike."%${query}%",skills.cs.{"${query}"}`);
  const { data, error } = await jobs;
  if (error) return jsonError(500, "internal", "직무를 불러오지 못했습니다.");
  const lower = query.toLowerCase();
  const items = query
    ? [...data].sort((a, b) => Number(b.name.toLowerCase().includes(lower)) - Number(a.name.toLowerCase().includes(lower)))
    : data;
  return Response.json({ items });
}
