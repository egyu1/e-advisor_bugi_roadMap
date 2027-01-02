// POST /api/public-roadmaps/{id}/copy  공개된 선배 로드맵을 내 비공개 로드맵으로 복사(요청서 5절)
//   { targetJobId?, startTerm?, creditLimit? }
//   - targetJobId: 복사본의 목표 직무. 원본이 직무를 공개하지 않았으면 필수.
//   - startTerm: 복사본의 첫 학기(예: 2027-1). 원본의 학기 순서를 유지한 채 이 학기부터 옮긴다. 생략하면 원본 학기 그대로.
//   - creditLimit: 모든 학기에 적용할 내 학점 상한(0~40). 생략하면 원본 학기별 상한.
//   응답 201: { roadmapId, reviewItems: [{ courseId, term, reasonCode }] }
//     reasonCode: expected_offering(같은 학기 이력만 있음, 예상 개설) / not_offered(그 학기 개설 근거 없음)
//   학점 상한을 넘는 학기가 있으면 저장하지 않고 422 credit_limit_exceeded:
//     details: { terms: [{ term, creditLimit, credits }], reviewItems: [{ courseId, term, reasonCode: "credit_exceeded" }] }
//   원본과 내 기존 로드맵은 바뀌지 않는다. 공개 범위(public_roadmaps 뷰)에 보이는 항목만 복사한다.
import { requireUser } from "@/lib/auth";
import { jsonError, TERM_PATTERN, UUID_PATTERN } from "@/lib/api/http";
import { invalid, missingRoadmap, nonEmpty, readBody, roadmapError, validLimit } from "@/lib/api/roadmaps";
import { offeringStatus, type Offering } from "@/lib/terms";

type Item = { courseId: string | null; activityId: string | null };
type Term = { term: string; creditLimit: number; memo: string | null; items: Item[] };

const termIndex = (term: string) => Number(term.slice(0, 4)) * 2 + Number(term.slice(5)) - 1;
const termAt = (index: number) => `${Math.floor(index / 2)}-${(index % 2) + 1}`;

export async function POST(request: Request, context: RouteContext<"/api/public-roadmaps/[id]/copy">) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  const { id } = await context.params;
  if (!UUID_PATTERN.test(id)) return invalid("로드맵 ID 형식이 올바르지 않습니다.");
  const body = request.headers.get("content-length") === "0" || !request.body ? {} : await readBody(request);
  if (!body) return invalid("JSON 객체를 보내 주세요.");
  const { targetJobId, startTerm, creditLimit } = body;
  if (targetJobId !== undefined && !nonEmpty(targetJobId)) return invalid("목표 직무 ID를 확인해 주세요.");
  if (startTerm !== undefined && (typeof startTerm !== "string" || !TERM_PATTERN.test(startTerm))) {
    return invalid("startTerm 은 2027-1 형식이어야 합니다.");
  }
  if (creditLimit !== undefined && !validLimit(creditLimit)) return invalid("학점 상한은 0~40 사이여야 합니다.");

  const db = auth.supabase;
  const { data: src, error: srcError } = await db.from("public_roadmaps")
    .select("id, title, job_id, terms").eq("id", id).maybeSingle();
  if (srcError) return roadmapError(srcError);
  if (!src) return missingRoadmap();
  const jobId = (targetJobId as string | undefined)?.trim() ?? (src.job_id as string | null);
  if (!jobId) return invalid("원본의 목표 직무가 비공개입니다. targetJobId 를 지정해 주세요.");

  const srcTerms = ((src.terms ?? []) as Term[]).slice().sort((a, b) => a.term.localeCompare(b.term));
  if (!srcTerms.length) return invalid("복사할 학기가 없는 로드맵입니다.");
  const offset = startTerm ? termIndex(startTerm as string) - termIndex(srcTerms[0].term) : 0;
  const terms = srcTerms.map((t) => ({
    from: t.term,
    term: termAt(termIndex(t.term) + offset),
    creditLimit: (creditLimit as number | undefined) ?? Number(t.creditLimit),
    memo: t.memo ?? null,
    items: t.items ?? [],
  }));

  const courseIds = [...new Set(terms.flatMap((t) => t.items.map((i) => i.courseId).filter((v): v is string => !!v)))];
  const { data: courses, error: courseError } = courseIds.length
    ? await db.from("courses").select("id, credits, offerings").in("id", courseIds)
    : { data: [], error: null };
  if (courseError) return roadmapError(courseError);
  const byId = new Map(courses.map((c) => [c.id as string, c]));

  // 내 학점 상한으로 저장할 수 있는지 먼저 확인한다(넘는 학기와 과목을 빠짐없이 알려 준다)
  const exceeded = terms.flatMap((t) => {
    const ids = t.items.map((i) => i.courseId).filter((v): v is string => !!v);
    const credits = ids.reduce((sum, c) => sum + Number(byId.get(c)?.credits ?? 0), 0);
    return credits > t.creditLimit ? [{ term: t.term, creditLimit: t.creditLimit, credits, courseIds: ids }] : [];
  });
  if (exceeded.length) {
    return jsonError(422, "credit_limit_exceeded", "학점 상한을 넘는 학기가 있어 복사하지 않았습니다. 상한을 높여 다시 시도해 주세요.", {
      terms: exceeded.map(({ term, creditLimit: limit, credits }) => ({ term, creditLimit: limit, credits })),
      reviewItems: exceeded.flatMap((e) => e.courseIds.map((courseId) => ({ courseId, term: e.term, reasonCode: "credit_exceeded" }))),
    });
  }

  const { data: created, error: createError } = await db.from("roadmaps").insert({
    title: `${(src.title as string | null) ?? "선배 로드맵"} 복사본`.slice(0, 100),
    job_id: jobId,
    terms: Object.fromEntries(terms.map((t) => [t.term, t.memo ? { creditLimit: t.creditLimit, memo: t.memo } : { creditLimit: t.creditLimit }])),
  }).select("id").single();
  if (createError) return roadmapError(createError);
  const roadmapId = created.id as string;

  const rows = terms.flatMap((t) => t.items.map((item, position) => ({
    roadmap_id: roadmapId,
    term: t.term,
    type: item.courseId ? "course" : "extracurricular",
    course_id: item.courseId,
    activity_id: item.courseId ? null : item.activityId,
    position,
  })));
  if (rows.length) {
    const { error } = await db.from("todos").insert(rows);
    if (error) {
      // 일부만 남지 않도록 방금 만든 복사본을 지운다
      await db.from("roadmaps").delete().eq("id", roadmapId).eq("user_id", auth.userId);
      return roadmapError(error);
    }
  }

  const reviewItems = terms.flatMap((t) => t.items.flatMap((item) => {
    if (!item.courseId) return [];
    const status = offeringStatus((byId.get(item.courseId)?.offerings ?? []) as Offering[], t.term);
    if (status === "listed") return [];
    return [{ courseId: item.courseId, term: t.term, reasonCode: status === "expected" ? "expected_offering" : "not_offered" }];
  }));
  return Response.json({ roadmapId, reviewItems }, { status: 201 });
}
