import { TERM_PATTERN } from "@/lib/api/http";
import { invalid, nonEmpty, readBody, roadmapError, summaryFields, validLimit } from "@/lib/api/roadmaps";
import { requireUser } from "@/lib/auth";

export async function GET() {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;

  const { data, error } = await auth.supabase
    .from("roadmaps")
    .select(summaryFields)
    .eq("user_id", auth.userId)
    .order("updated_at", { ascending: false })
    .order("id");

  if (error) return roadmapError(error);
  return Response.json({ items: data });
}

export async function POST(request: Request) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;

  const body = await readBody(request);
  if (!body) return invalid("JSON 객체를 보내 주세요.");
  const { title, jobId, startTerm, endTerm, creditLimit = 18 } = body;
  if (!nonEmpty(title) || !nonEmpty(jobId)) return invalid("제목과 목표 직무를 입력해 주세요.");
  if (typeof startTerm !== "string" || !TERM_PATTERN.test(startTerm) ||
      typeof endTerm !== "string" || !TERM_PATTERN.test(endTerm) || startTerm > endTerm) {
    return invalid("시작·종료 학기를 2027-1 형식으로 순서대로 입력해 주세요.");
  }
  if (!validLimit(creditLimit)) return invalid("학점 상한은 0~40 사이여야 합니다.");

  const { data: id, error } = await auth.supabase.rpc("create_roadmap", {
    map_title: title.trim(),
    job: jobId.trim(),
    start_term: startTerm,
    end_term: endTerm,
    initial_limit: creditLimit,
  });
  if (error) return roadmapError(error);

  return Response.json({ id }, {
    status: 201,
    headers: { Location: `/api/roadmaps/${id}` },
  });
}
