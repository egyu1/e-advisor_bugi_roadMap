import { jsonError, TERM_PATTERN } from "@/lib/api/http";
import {
  invalid, missingRoadmap, nonEmpty, readBody, roadmapError, roadmapFields, validLimit,
} from "@/lib/api/roadmaps";
import { requireUser } from "@/lib/auth";
import { categoryFields, type Student } from "@/lib/categories";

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

  const [{ data, error }, { data: profile }] = await Promise.all([
    auth.supabase
      .from("roadmaps")
      .select(detailFields)
      .eq("id", auth.id)
      .eq("user_id", auth.userId)
      .order("position", { referencedTable: "todos" })
      .order("id", { referencedTable: "todos" })
      .maybeSingle(),
    // 과목 이수구분을 학번·트랙에 맞춰 보여 주기 위해(실패해도 기본 이수구분으로 표시)
    auth.supabase.from("profiles").select("admission_year, track_ids").eq("user_id", auth.userId).maybeSingle(),
  ]);
  if (error) return roadmapError(error);
  if (!data) return missingRoadmap();

  const student: Student = {
    admissionYear: profile?.admission_year as number | null | undefined,
    trackIds: profile?.track_ids as string[] | null | undefined,
  };
  return Response.json(toDetail(data, student));
}

const detailFields = `${roadmapFields}, todos(
  id, term, type, courseId:course_id, activityId:activity_id, section,
  title, memo, position, status, course:courses(name, credits, track_rules), activity:extracurriculars(title)
)`;

type DetailCourse = { name: string; credits: number | string; track_rules?: unknown };

// student 가 없으면(PATCH 응답) 강의계획서 기본 이수구분으로 표시한다.
function toDetail<T extends { terms: unknown; todos: { term: string; course: unknown }[] }>(data: T, student?: Student) {
  const { terms, todos: rawTodos, ...summary } = data;
  // course: { name, credits, category, categoryName } (이수구분을 모르면 category 가 null)
  const todos = rawTodos.map((todo) => {
    if (!todo.course) return todo;
    const { track_rules: rules, ...course } = todo.course as DetailCourse;
    return { ...todo, course: { ...course, ...categoryFields(rules, student) } };
  });
  const settings = terms as Record<string, TermSettings>;
  const semesters = Object.keys(settings).sort().map((term) => ({
    term,
    ...settings[term],
    todos: todos.filter((todo) => todo.term === term),
  }));
  return { ...summary, terms: semesters };
}

// { term, creditLimit }으로 학기를 추가하거나 기존 학기의 상한을 변경한다.
export async function PATCH(request: Request, context: Context) {
  const auth = await requireRoadmapContext(context);
  if (auth instanceof Response) return auth;
  const body = await readBody(request);
  if (!body) return invalid("JSON 객체를 보내 주세요.");

  const { title, jobId, term, creditLimit } = body;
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
  if (term !== undefined || creditLimit !== undefined) {
    if (typeof term !== "string" || !TERM_PATTERN.test(term) || !validLimit(creditLimit)) {
      return invalid("학기(2027-1)와 학점 상한(0~40)을 함께 입력해 주세요.");
    }
    const { data, error } = await auth.supabase
      .from("roadmaps")
      .select("terms, updated_at")
      .eq("id", auth.id)
      .eq("user_id", auth.userId)
      .maybeSingle();
    if (error) return roadmapError(error);
    if (!data) return missingRoadmap();

    const terms = data.terms as Record<string, TermSettings>;
    if (!terms[term] && Object.keys(terms).length >= 40) return invalid("최대 40학기까지 추가할 수 있습니다.");
    changes.terms = { ...terms, [term]: { ...terms[term], creditLimit } };
    version = data.updated_at;
  }
  if (!Object.keys(changes).length) return invalid("수정할 항목을 입력해 주세요.");

  let query = auth.supabase.from("roadmaps").update(changes)
    .eq("id", auth.id).eq("user_id", auth.userId);
  // 읽은 뒤 다른 요청이 학기 설정을 바꿨다면 이전 JSON으로 덮어쓰지 않는다.
  if (version) query = query.eq("updated_at", version);
  const { data, error } = await query.select(detailFields)
    .order("position", { referencedTable: "todos" })
    .order("id", { referencedTable: "todos" })
    .maybeSingle();
  if (error) return roadmapError(error);
  if (!data && version) return jsonError(409, "conflict", "로드맵이 변경되었습니다. 다시 조회해 주세요.");
  if (!data) return missingRoadmap();
  return Response.json(toDetail(data));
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
