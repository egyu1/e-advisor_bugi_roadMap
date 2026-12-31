import { requireUser } from "@/lib/auth";
import { UUID_PATTERN } from "@/lib/api/http";
import { invalid, missingRoadmap, readBody, roadmapError } from "@/lib/api/roadmaps";

const fields = "id, visibility, showIdentity:show_identity, showCourses:show_courses, showActivities:show_activities, showTermNotes:show_term_notes";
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
  const changes: Record<string, string | boolean> = { visibility: body.visibility };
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
