// PATCH /api/todos/{id}/status  { status, creditCategory?, creditTrack? }
//   status: planned | in_progress | done
//   교과목을 done 으로 바꾸면 이수 기록(course_history)에 학점을 인정한다(DB 함수 complete_course).
//     인정 이수구분(creditCategory: major_required | major_elective | general | other)은
//     요청 값 > 과목 track_rules(내 입학년도·트랙 일치) 순으로 정하고, 둘 다 없으면 422.
//   done 이던 교과목을 다른 상태로 되돌리면 그 학기에 인정한 이수 기록을 지운다.
//   비교과·직접 입력 항목은 상태만 바뀐다.
import { jsonError, UUID_PATTERN } from "@/lib/api/http";
import { invalid, readBody } from "@/lib/api/roadmaps";
import { todoFields, TODO_STATUSES, toTodo, type TodoStatus } from "@/lib/api/todos";
import { requireUser } from "@/lib/auth";

const CATEGORIES = ["major_required", "major_elective", "general", "other"] as const;
type Category = (typeof CATEGORIES)[number];
type TrackRule = { admissionYear?: number; trackId?: string | null; category?: string };

export async function PATCH(request: Request, context: RouteContext<"/api/todos/[id]/status">) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  const { id } = await context.params;
  if (!UUID_PATTERN.test(id)) return invalid("항목 ID 형식이 올바르지 않습니다.");
  const body = await readBody(request);
  if (!body) return invalid("JSON 객체를 보내 주세요.");

  const status = body.status as TodoStatus;
  if (!TODO_STATUSES.includes(status)) return invalid("status 는 planned, in_progress, done 중 하나여야 합니다.");
  const reqCategory = body.creditCategory;
  if (reqCategory !== undefined && !CATEGORIES.includes(reqCategory as Category)) {
    return invalid("creditCategory 는 major_required, major_elective, general, other 중 하나여야 합니다.");
  }
  const reqTrack = body.creditTrack ?? null;
  if (reqTrack !== null && (typeof reqTrack !== "string" || reqTrack.length > 40)) return invalid("creditTrack 이 올바르지 않습니다.");

  const db = auth.supabase;
  const { data: todo, error: loadError } = await db
    .from("todos")
    .select("id, type, status, term, course_id, courses(track_rules)")
    .eq("id", id)
    .maybeSingle();
  if (loadError) return jsonError(500, "internal", "항목을 불러오지 못했습니다.");
  if (!todo) return jsonError(404, "not_found", "항목을 찾을 수 없습니다.");

  if (todo.type === "course" && status === "done") {
    let category = reqCategory as Category | undefined;
    let track = reqTrack as string | null;
    if (!category) {
      const { data: profile } = await db
        .from("profiles")
        .select("admission_year, track_ids")
        .eq("user_id", auth.userId)
        .maybeSingle();
      const rules = ((todo.courses as unknown as { track_rules: TrackRule[] } | null)?.track_rules ?? []).filter(
        (r) => r.admissionYear === profile?.admission_year && CATEGORIES.includes(r.category as Category),
      );
      const rule =
        rules.find((r) => r.trackId && (profile?.track_ids as string[] | undefined)?.includes(r.trackId)) ??
        rules.find((r) => !r.trackId);
      if (rule) {
        category = rule.category as Category;
        track = rule.trackId ?? null;
      }
    }
    if (!category) return invalid("이 과목의 이수구분을 알 수 없습니다. creditCategory 를 함께 보내 주세요.");

    const { error } = await db.rpc("complete_course", { todo_id: id, credit_category: category, credit_track: track });
    if (error) {
      console.error("[todos/status] complete_course failed:", error.code);
      return jsonError(500, "internal", "이수 처리에 실패했습니다.");
    }
  } else {
    const { error } = await db.from("todos").update({ status }).eq("id", id);
    if (error) {
      console.error("[todos/status] update failed:", error.code);
      return jsonError(500, "internal", "상태를 바꾸지 못했습니다.");
    }
    if (todo.type === "course" && todo.status === "done" && status !== "done") {
      const { error: delError } = await db
        .from("course_history")
        .delete()
        .eq("user_id", auth.userId)
        .eq("course_id", todo.course_id)
        .eq("term", todo.term);
      if (delError) console.error("[todos/status] history cleanup failed:", delError.code);
    }
  }

  const { data, error } = await db.from("todos").select(todoFields).eq("id", id).single();
  if (error) return jsonError(500, "internal", "항목을 불러오지 못했습니다.");
  return Response.json(toTodo(data));
}
