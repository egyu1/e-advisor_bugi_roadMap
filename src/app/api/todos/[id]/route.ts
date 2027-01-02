// PATCH  /api/todos/{id}  { term?, title?, memo?, section?, position? }
//   학기를 옮기면 옮길 학기의 학점 상한을 검사한다(교과목만, 초과 시 422 credit_limit_exceeded).
//   옮길 학기에 개설 근거가 없는 교과목이면 422 course_not_offered(details: { term, courseIds, courses }).
//   옮길 학기에 같은 과목이 있으면 409(details: { todoId, courseId, term } 기존 항목 위치).
// DELETE /api/todos/{id}  항목 삭제(이수 기록 course_history 는 유지)
import { jsonError, TERM_PATTERN, UUID_PATTERN } from "@/lib/api/http";
import { invalid, readBody } from "@/lib/api/roadmaps";
import { checkCreditLimit, creditExceededMessage, findDuplicate, loadStudent, todoFields, toTodo } from "@/lib/api/todos";
import { requireUser } from "@/lib/auth";
import { notOfferedIn, notOfferedMessage } from "@/lib/terms";

type Context = RouteContext<"/api/todos/[id]">;
const missingTodo = () => jsonError(404, "not_found", "항목을 찾을 수 없습니다.");

export async function PATCH(request: Request, context: Context) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  const { id } = await context.params;
  if (!UUID_PATTERN.test(id)) return invalid("항목 ID 형식이 올바르지 않습니다.");
  const body = await readBody(request);
  if (!body) return invalid("JSON 객체를 보내 주세요.");

  const db = auth.supabase;
  const { data: todo, error: loadError } = await db
    .from("todos")
    .select("id, roadmap_id, term, type, courses(id, name, credits, offerings)")
    .eq("id", id)
    .maybeSingle();
  if (loadError) return jsonError(500, "internal", "항목을 불러오지 못했습니다.");
  if (!todo) return missingTodo();

  const changes: Record<string, unknown> = {};
  if (body.title !== undefined) {
    const title = typeof body.title === "string" ? body.title.trim() : "";
    if (title.length > 100) return invalid("제목은 100자 이하여야 합니다.");
    if (todo.type === "custom" && !title) return invalid("직접 입력 항목의 제목은 비울 수 없습니다.");
    changes.title = title || null;
  }
  if (body.memo !== undefined) {
    if (body.memo !== null && (typeof body.memo !== "string" || body.memo.length > 1000)) {
      return invalid("메모는 1000자 이하여야 합니다.");
    }
    changes.memo = body.memo;
  }
  if (body.section !== undefined) {
    if (todo.type !== "course" || (body.section !== null && (typeof body.section !== "string" || body.section.length > 10))) {
      return invalid("분반은 교과목에만 10자 이하로 지정할 수 있습니다.");
    }
    changes.section = body.section;
  }
  if (body.position !== undefined) {
    if (!Number.isInteger(body.position) || (body.position as number) < 0) return invalid("position 은 0 이상 정수여야 합니다.");
    changes.position = body.position;
  }
  if (body.term !== undefined && body.term !== todo.term) {
    const term = body.term;
    if (typeof term !== "string" || !TERM_PATTERN.test(term)) return invalid("학기를 2027-1 형식으로 입력해 주세요.");
    const course = todo.courses as unknown as { id: string; name: string; credits: number | string; offerings: unknown } | null;
    if (course) {
      const notOffered = notOfferedIn([course], term);
      if (notOffered.length) {
        return jsonError(422, "course_not_offered", notOfferedMessage(notOffered, term), {
          term, courseIds: notOffered.map((c) => c.courseId), courses: notOffered,
        });
      }
    }
    const credits = Number(course?.credits ?? 0);
    const check = await checkCreditLimit(db, todo.roadmap_id, term, credits, id);
    if (check.kind === "error") return jsonError(500, "internal", "로드맵을 확인하지 못했습니다.");
    if (check.kind === "notFound") return missingTodo();
    if (check.kind === "termMissing") return invalid(`로드맵에 없는 학기입니다: ${term}`);
    if (check.kind === "exceeded") {
      return jsonError(422, "credit_limit_exceeded", creditExceededMessage(check.exceeded), check.exceeded);
    }
    changes.term = term;
  }
  if (!Object.keys(changes).length) return invalid("수정할 항목을 입력해 주세요.");

  const { data, error } = await db.from("todos").update(changes).eq("id", id).select(todoFields).maybeSingle();
  if (error) {
    if (error.code === "23505") {
      const course = todo.courses as unknown as { id: string } | null;
      const dup = course && typeof changes.term === "string"
        ? await findDuplicate(db, todo.roadmap_id as string, changes.term, { courseIds: [course.id] })
        : null;
      return jsonError(409, "conflict", "옮길 학기에 이미 같은 과목이 있습니다.", dup ?? undefined);
    }
    if (error.code === "23514") return jsonError(422, "credit_limit_exceeded", "학기 학점 상한을 넘습니다. 다시 조회해 주세요.");
    console.error("[todos/id] update failed:", error.code);
    return jsonError(500, "internal", "항목을 수정하지 못했습니다.");
  }
  if (!data) return missingTodo();
  return Response.json(toTodo(data, await loadStudent(db, auth.userId)));
}

export async function DELETE(_request: Request, context: Context) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  const { id } = await context.params;
  if (!UUID_PATTERN.test(id)) return invalid("항목 ID 형식이 올바르지 않습니다.");

  const { data, error } = await auth.supabase.from("todos").delete().eq("id", id).select("id").maybeSingle();
  if (error) {
    console.error("[todos/id] delete failed:", error.code);
    return jsonError(500, "internal", "항목을 삭제하지 못했습니다.");
  }
  if (!data) return missingTodo();
  return new Response(null, { status: 204 });
}
