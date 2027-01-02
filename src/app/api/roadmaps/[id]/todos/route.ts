// POST /api/roadmaps/{id}/todos  학기에 항목 담기
//   { type: "course" | "extracurricular" | "custom", term, refId?, title?, memo?, section? }
//   - course: refId = 과목 코드. 학기 학점 상한을 넘으면 422(credit_limit_exceeded, details 에 학점 정보).
//             같은 학기에 같은 과목이면 409(details: { todoId, courseId, term } 기존 항목 위치).
//             그 학기에 개설 근거가 없는(offering=none) 과목이 있으면 422 course_not_offered
//             (details: { term, courseIds, courses[{courseId,name,offeredSemesters}] }). 일괄 담기는 전부 저장되거나 전부 실패한다.
//             다른 학기에 같은 과목을 담는 것(재수강 계획)은 허용한다.
//   - extracurricular: refId = 비교과 코드. 같은 학기에 같은 비교과가 있으면 409(details: { todoId, activityId, term }).
//   - custom: title 필수(교양 등 직접 입력). 학점 계산에서 제외된다.
//   성공: 201 + 담은 항목(GET /api/roadmaps/{id} 의 todos 항목과 같은 형식)
import { COURSE_ID_PATTERN, jsonError, TERM_PATTERN, UUID_PATTERN } from "@/lib/api/http";
import { invalid, missingRoadmap, readBody } from "@/lib/api/roadmaps";
import {
  checkCreditLimit, creditExceededMessage, findDuplicate, loadStudent, todoFields, TODO_TYPES, toTodo, type TodoType,
} from "@/lib/api/todos";
import { requireUser } from "@/lib/auth";
import { notOfferedIn, notOfferedMessage } from "@/lib/terms";

export async function POST(request: Request, context: RouteContext<"/api/roadmaps/[id]/todos">) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  const { id: roadmapId } = await context.params;
  if (!UUID_PATTERN.test(roadmapId)) return invalid("로드맵 ID 형식이 올바르지 않습니다.");
  const body = await readBody(request);
  if (!body) return invalid("JSON 객체를 보내 주세요.");

  const batch = body.courseIds !== undefined;
  const type = (batch && body.type === undefined ? "course" : body.type) as TodoType;
  const term = body.term;
  const refId = typeof body.refId === "string" ? body.refId.trim() : "";
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const memo = body.memo ?? null;
  const section = body.section ?? null;

  if (!TODO_TYPES.includes(type)) return invalid("type 은 course, extracurricular, custom 중 하나여야 합니다.");
  if (typeof term !== "string" || !TERM_PATTERN.test(term)) return invalid("학기를 2027-1 형식으로 입력해 주세요.");
  if (title.length > 100) return invalid("제목은 100자 이하여야 합니다.");
  if (memo !== null && (typeof memo !== "string" || memo.length > 1000)) return invalid("메모는 1000자 이하여야 합니다.");
  if (section !== null && (type !== "course" || typeof section !== "string" || section.length > 10)) {
    return invalid("분반은 교과목에만 10자 이하로 지정할 수 있습니다.");
  }
  if (type === "custom" && !title) return invalid("직접 입력 항목에는 제목이 필요합니다.");
  if (batch && (type !== "course" || body.refId !== undefined || section !== null)) {
    return invalid("courseIds는 교과목 일괄 담기에만 사용하며 refId와 분반은 생략해 주세요.");
  }
  if (!batch && type !== "custom" && !refId) return invalid("refId 가 필요합니다.");
  const ids = batch ? body.courseIds : [refId];
  if (!Array.isArray(ids) || !ids.length || ids.length > 100 ||
      (type === "course" && !ids.every((value) => typeof value === "string" && COURSE_ID_PATTERN.test(value)))) {
    return invalid("유효한 과목 코드를 1~100개 입력해 주세요.");
  }
  if (new Set(ids).size !== ids.length) return jsonError(409, "conflict", "중복된 과목 코드가 있습니다.");

  const db = auth.supabase;
  if (type === "extracurricular") {
    const dup = await findDuplicate(db, roadmapId, term, { activityId: refId });
    if (dup) return jsonError(409, "conflict", "이미 이 학기에 담은 비교과입니다.", dup);
  }

  let credits = 0;
  if (type === "course") {
    const { data: courses, error } = await db.from("courses").select("id, name, credits, offerings").in("id", ids);
    if (error) return jsonError(500, "internal", "과목 정보를 확인하지 못했습니다.");
    if (courses.length !== ids.length) return invalid("존재하지 않는 과목입니다.");
    const notOffered = notOfferedIn(courses, term);
    if (notOffered.length) {
      return jsonError(422, "course_not_offered", notOfferedMessage(notOffered, term), {
        term, courseIds: notOffered.map((c) => c.courseId), courses: notOffered,
      });
    }
    credits = courses.reduce((sum, course) => sum + Number(course.credits), 0);
  }
  const check = await checkCreditLimit(db, roadmapId, term, credits);
  if (check.kind === "error") return jsonError(500, "internal", "로드맵을 확인하지 못했습니다.");
  if (check.kind === "notFound") return missingRoadmap();
  if (check.kind === "termMissing") return invalid(`로드맵에 없는 학기입니다: ${term}`);
  if (check.kind === "exceeded") {
    return jsonError(422, "credit_limit_exceeded", creditExceededMessage(check.exceeded), check.exceeded);
  }

  // 학기 안 마지막 순서 다음에 배치
  const { data: last, error: positionError } = await db
    .from("todos")
    .select("position")
    .eq("roadmap_id", roadmapId)
    .eq("term", term)
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (positionError) return jsonError(500, "internal", "항목 순서를 확인하지 못했습니다.");

  const { data, error } = await db
    .from("todos")
    .insert(ids.map((itemId, index) => ({
      roadmap_id: roadmapId,
      term,
      type,
      course_id: type === "course" ? itemId : null,
      activity_id: type === "extracurricular" ? refId : null,
      section: type === "course" ? section : null,
      title: title || null,
      memo,
      position: (last?.position ?? -1) + 1 + index,
    })))
    .select(todoFields)
    .order("position");

  if (error) {
    if (error.code === "23505") {
      const dup = await findDuplicate(db, roadmapId, term, { courseIds: ids as string[] });
      return jsonError(409, "conflict", "이미 이 학기에 담은 과목입니다.", dup ?? undefined);
    }
    // 사전 검사 뒤 다른 요청이 먼저 담은 경우 DB 트리거가 막는다
    if (error.code === "23514") return jsonError(422, "credit_limit_exceeded", "학기 학점 상한을 넘습니다. 다시 조회해 주세요.");
    if (error.code === "23503") return invalid("존재하지 않는 비교과 또는 과목입니다.");
    console.error("[todos] insert failed:", error.code);
    return jsonError(500, "internal", "항목을 담지 못했습니다.");
  }
  const ctx = await loadStudent(db, auth.userId);
  const items = data.map((row) => toTodo(row, ctx));
  return Response.json(batch ? { items } : items[0], { status: 201 });
}
