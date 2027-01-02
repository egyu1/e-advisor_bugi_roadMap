import { jsonError, TERM_PATTERN } from "@/lib/api/http";
import {
  invalid, missingRoadmap, nonEmpty, readBody, roadmapError, roadmapFields, validLimit,
} from "@/lib/api/roadmaps";
import { requireUser } from "@/lib/auth";
import type { SupabaseClient } from "@supabase/supabase-js";
import { categoryFields, recordedCategoryFields, type Student } from "@/lib/categories";
import { offeringStatus, type Offering } from "@/lib/terms";

type Context = RouteContext<"/api/roadmaps/[id]">;
type TermSettings = { creditLimit: number; memo?: string | null };

async function requireRoadmapContext(context: Context) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  const { id } = await context.params;
  if (!/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(id)) {
    return invalid("로드맵 ID 형식이 올바르지 않습니다.");
  }
  return { ...auth, id };
}

export async function GET(_request: Request, context: Context) {
  const auth = await requireRoadmapContext(context);
  if (auth instanceof Response) return auth;

  const [{ data, error }, student] = await Promise.all([
    auth.supabase
      .from("roadmaps")
      .select(detailFields)
      .eq("id", auth.id)
      .eq("user_id", auth.userId)
      .order("position", { referencedTable: "todos" })
      .order("id", { referencedTable: "todos" })
      .maybeSingle(),
    loadStudent(auth.supabase, auth.userId),
  ]);
  if (error) return roadmapError(error);
  if (!data) return missingRoadmap();
  return Response.json(toDetail(data, student));
}

const detailFields = `${roadmapFields}, todos(
  id, term, type, courseId:course_id, activityId:activity_id, section,
  title, memo, position, status, course:courses(name, credits, offerings, track_rules), activity:extracurriculars(title)
)`;

type StudentContext = { student: Student; records: Map<string, { category: unknown; trackId: unknown }> };

// 과목 이수구분을 학번·트랙에 맞춰 보여 주고, 이수 완료 과목은 실제 인정 기록을 쓰기 위해.
// 조회에 실패해도 상세는 돌려준다(기본 이수구분으로 표시).
async function loadStudent(db: SupabaseClient, userId: string): Promise<StudentContext> {
  const [{ data: profile }, { data: history }] = await Promise.all([
    db.from("profiles").select("admission_year, track_ids").eq("user_id", userId).maybeSingle(),
    db.from("course_history").select("course_id, category, track_id").eq("user_id", userId),
  ]);
  return {
    student: {
      admissionYear: profile?.admission_year as number | null | undefined,
      trackIds: profile?.track_ids as string[] | null | undefined,
    },
    records: new Map((history ?? []).map((h) => [h.course_id as string, { category: h.category, trackId: h.track_id }])),
  };
}

type DetailCourse = { name: string; credits: number | string; offerings?: Offering[]; track_rules?: unknown };
type DetailTodo = { term: string; status?: string; courseId?: string | null; course: unknown };

// course: { name, credits, offering, category, categoryName, creditTrack }
//   offering: 그 학기 개설 판단(listed / expected / none)
//   이수 완료(done) 과목은 실제 인정 기록(course_history)의 이수구분, 그 밖에는 학번·트랙 규칙. 모르면 null.
function toDetail<T extends { terms: unknown; todos: DetailTodo[] }>(data: T, ctx: StudentContext) {
  const { terms, todos: rawTodos, ...summary } = data;
  const todos = rawTodos.map((todo) => {
    if (!todo.course) return todo;
    const { track_rules: rules, offerings, ...course } = todo.course as DetailCourse;
    const record = todo.status === "done" && todo.courseId ? ctx.records.get(todo.courseId) : undefined;
    return {
      ...todo,
      course: {
        ...course,
        offering: offeringStatus(offerings ?? [], todo.term),
        ...(record ? recordedCategoryFields(record) : categoryFields(rules, ctx.student)),
      },
    };
  });
  const settings = terms as Record<string, TermSettings>;
  const semesters = Object.keys(settings).sort().map((term) => ({
    term,
    ...settings[term],
    todos: todos.filter((todo) => todo.term === term),
  }));
  return { ...summary, terms: semesters };
}

// PATCH { title?, jobId?, term?, creditLimit?, memo? }
//   - 새 학기 추가: { term, creditLimit } (둘 다 필요, memo 는 선택)
//   - 기존 학기 수정: { term, creditLimit? , memo? } 중 보낸 것만 바꾼다. memo: null 이면 학기 메모 삭제(200자 이내).
//     학기 메모는 학기 단위 메모이고, 과목·활동 항목의 메모(todos.memo)와는 별개다.
export async function PATCH(request: Request, context: Context) {
  const auth = await requireRoadmapContext(context);
  if (auth instanceof Response) return auth;
  const body = await readBody(request);
  if (!body) return invalid("JSON 객체를 보내 주세요.");

  const { title, jobId, term, creditLimit, memo } = body;
  const changes: { title?: string; job_id?: string; terms?: Record<string, TermSettings> } = {};
  if (title !== undefined) {
    if (!nonEmpty(title)) return invalid("제목을 입력해 주세요.");
    changes.title = title.trim();
  }
  if (jobId !== undefined) {
    if (!nonEmpty(jobId)) return invalid("목표 직무를 입력해 주세요.");
    changes.job_id = jobId.trim();
  }

  let version: string | undefined;
  if (term !== undefined || creditLimit !== undefined || memo !== undefined) {
    if (typeof term !== "string" || !TERM_PATTERN.test(term)) return invalid("학기(2027-1)를 입력해 주세요.");
    if (creditLimit !== undefined && !validLimit(creditLimit)) return invalid("학점 상한은 0~40 사이여야 합니다.");
    if (memo !== undefined && memo !== null && (typeof memo !== "string" || memo.length > 200)) {
      return invalid("학기 메모는 200자 이내로 입력해 주세요.");
    }
    if (creditLimit === undefined && memo === undefined) return invalid("학점 상한(creditLimit) 또는 메모(memo)를 함께 보내 주세요.");
    const { data, error } = await auth.supabase
      .from("roadmaps")
      .select("terms, updated_at")
      .eq("id", auth.id)
      .eq("user_id", auth.userId)
      .maybeSingle();
    if (error) return roadmapError(error);
    if (!data) return missingRoadmap();

    const terms = data.terms as Record<string, TermSettings>;
    if (!terms[term]) {
      if (creditLimit === undefined) return invalid("새 학기를 추가하려면 학점 상한(creditLimit)이 필요합니다.");
      if (Object.keys(terms).length >= 40) return invalid("최대 40학기까지 추가할 수 있습니다.");
    }
    const next: TermSettings = { ...terms[term] };
    if (creditLimit !== undefined) next.creditLimit = creditLimit as number;
    if (memo === null) delete next.memo;
    else if (memo !== undefined) next.memo = memo as string;
    changes.terms = { ...terms, [term]: next };
    version = data.updated_at;
  }
  if (!Object.keys(changes).length) return invalid("수정할 항목을 입력해 주세요.");

  let query = auth.supabase.from("roadmaps").update(changes)
    .eq("id", auth.id).eq("user_id", auth.userId);
  // 읽은 뒤 다른 요청이 학기 설정을 바꿨다면 이전 JSON으로 덮어쓰지 않는다.
  if (version) query = query.eq("updated_at", version);
  const [{ data, error }, student] = await Promise.all([
    query.select(detailFields)
      .order("position", { referencedTable: "todos" })
      .order("id", { referencedTable: "todos" })
      .maybeSingle(),
    loadStudent(auth.supabase, auth.userId),
  ]);
  if (error) return roadmapError(error);
  if (!data && version) return jsonError(409, "conflict", "로드맵이 변경되었습니다. 다시 조회해 주세요.");
  if (!data) return missingRoadmap();
  return Response.json(toDetail(data, student));
}

export async function DELETE(_request: Request, context: Context) {
  const auth = await requireRoadmapContext(context);
  if (auth instanceof Response) return auth;
  const { data, error } = await auth.supabase
    .from("roadmaps")
    .delete()
    .eq("id", auth.id)
    .eq("user_id", auth.userId)
    .select("id")
    .maybeSingle();
  if (error) return roadmapError(error);
  if (!data) return missingRoadmap();
  return new Response(null, { status: 204 });
}
