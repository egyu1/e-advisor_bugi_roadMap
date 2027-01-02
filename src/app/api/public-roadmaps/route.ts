// GET /api/public-roadmaps?q=&jobId=&major=&page=&pageSize=
// 공개된 선배 로드맵 목록(화면 05).
// - q: 목표 직무 키워드(6-1). 직무명에 q 가 들어간 직무의 로드맵과, 제목에 q 가 들어간 로드맵을 찾는다.
//   (제목·직무는 작성자가 "직무·제목 공개"를 켠 로드맵만 보인다. 끈 로드맵은 키워드로 찾을 수 없다.)
// - jobId: 직무 코드로 정확히 거르기, major: 전공 코드로 거르기(6-2).
// 응답 항목: { id, title, majorId, jobId, jobName }
import { requireUser } from "@/lib/auth";
import { invalid, roadmapError } from "@/lib/api/roadmaps";

export async function GET(request: Request) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  const params = new URL(request.url).searchParams;
  const job = params.get("jobId")?.trim();
  const major = params.get("major")?.trim();
  // PostgREST 필터 문법을 깨는 문자 제거
  const q = (params.get("q") ?? "").replace(/[%_\\"(),*.]/g, " ").trim().slice(0, 50);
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
  if (q) {
    const { data: jobs, error } = await auth.supabase.from("jobs").select("id").ilike("name", `%${q}%`).limit(100);
    if (error) return roadmapError(error);
    const filters = [`title.ilike."%${q}%"`];
    if (jobs.length) filters.push(`job_id.in.(${jobs.map((j) => `"${j.id}"`).join(",")})`);
    query = query.or(filters.join(","));
  }
  const { data, count, error } = await query;
  if (error) return roadmapError(error);

  // 직무 이름 붙이기(목록 표시용)
  const jobIds = [...new Set(data.map((r) => r.jobId).filter((id): id is string => typeof id === "string"))];
  const names = new Map<string, string>();
  if (jobIds.length) {
    const { data: jobs, error: jobError } = await auth.supabase.from("jobs").select("id, name").in("id", jobIds);
    if (jobError) return roadmapError(jobError);
    for (const j of jobs) names.set(j.id as string, j.name as string);
  }
  const items = data.map((r) => ({ ...r, jobName: r.jobId ? (names.get(r.jobId) ?? null) : null }));
  return Response.json({ items, total: count, page, pageSize });
}
