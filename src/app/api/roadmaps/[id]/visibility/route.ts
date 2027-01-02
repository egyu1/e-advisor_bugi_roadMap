// GET /api/roadmaps/{id}/visibility  공개 설정
// PUT /api/roadmaps/{id}/visibility  { visibility, showIdentity?, showCourses?, showActivities?, showTermNotes?, authorAlias? }
//   authorAlias: 공개 화면에 보일 작성자 별칭(1~20자, null 이면 삭제). 실명은 어떤 경우에도 보이지 않는다.
import { requireUser } from "@/lib/auth";
import { UUID_PATTERN } from "@/lib/api/http";
import { invalid, missingRoadmap, readBody, roadmapError } from "@/lib/api/roadmaps";

const fields = "id, visibility, showIdentity:show_identity, showCourses:show_courses, showActivities:show_activities, showTermNotes:show_term_notes, authorAlias:author_alias";
const flags = {
  showIdentity: "show_identity",
  showCourses: "show_courses",
  showActivities: "show_activities",
  showTermNotes: "show_term_notes",
};

type Context = RouteContext<"/api/roadmaps/[id]/visibility">;

export async function GET(_request: Request, context: Context) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  const { id } = await context.params;
  if (!UUID_PATTERN.test(id)) return invalid("로드맵 ID 형식이 올바르지 않습니다.");
  const { data, error } = await auth.supabase.from("roadmaps").select(fields)
    .eq("id", id).eq("user_id", auth.userId).maybeSingle();
  if (error) return roadmapError(error);
  return data ? Response.json(data) : missingRoadmap();
}

export async function PUT(request: Request, context: Context) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  const { id } = await context.params;
  if (!UUID_PATTERN.test(id)) return invalid("로드맵 ID 형식이 올바르지 않습니다.");
  const body = await readBody(request);
  if (!body || (body.visibility !== "private" && body.visibility !== "public")) {
    return invalid("visibility는 public 또는 private이어야 합니다.");
  }
  const changes: Record<string, string | boolean | null> = { visibility: body.visibility };
  if (body.authorAlias !== undefined) {
    const alias = body.authorAlias;
    if (alias !== null && (typeof alias !== "string" || alias.trim().length > 20)) return invalid("별칭은 20자 이내로 입력해 주세요.");
    changes.author_alias = typeof alias === "string" && alias.trim() ? alias.trim() : null;
  }
  for (const [key, column] of Object.entries(flags)) {
    const value = body[key];
    if (value === undefined) continue;
    if (typeof value !== "boolean") return invalid(`${key} 값은 true 또는 false여야 합니다.`);
    changes[column] = value;
  }
  const { data, error } = await auth.supabase.from("roadmaps").update(changes)
    .eq("id", id).eq("user_id", auth.userId).select(fields).maybeSingle();
  if (error) return roadmapError(error);
  return data ? Response.json(data) : missingRoadmap();
}
