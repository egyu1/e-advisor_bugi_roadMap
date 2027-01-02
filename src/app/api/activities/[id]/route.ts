// GET    /api/activities/{id}  활동 하나
// PATCH  /api/activities/{id}  활동 수정: 보낸 필드만 바뀐다(유형은 변경 불가, 필수 필드는 비울 수 없음).
//   images: 보내면 사진 목록 전체를 이 목록(sortOrder 순)으로 바꾼다. attachmentId: null 이면 첨부 해제.
//   awardIds(PROJECT): 생략하면 기존 연결 유지, [] 이면 전부 해제, 목록을 보내면 그 수상만 연결(다른 프로젝트에서 옮겨 옴).
//   projectId / entryName(AWARD): 하나를 넣으면 다른 하나는 비운다.
//   활동에서 빠진 파일은 저장소에 남는다(DELETE /api/files/{id} 로 지움).
// DELETE /api/activities/{id}  활동 삭제. 이 활동만 쓰던 사진·첨부 파일도 지운다.
//   프로젝트를 지우면 연결된 수상은 남고 projectId 만 null 이 된다.
import { requireUser } from "@/lib/auth";
import { UUID_PATTERN } from "@/lib/api/http";
import { invalid, readBody } from "@/lib/api/roadmaps";
import {
  activityColumns, activityError, checkProject, linkAwards, missingActivity, parseActivity, removeUnusedFiles,
  resolveFiles, toActivities, type ActivityRow,
} from "@/lib/api/activities";

type Context = RouteContext<"/api/activities/[id]">;

async function load(auth: { supabase: import("@supabase/supabase-js").SupabaseClient; userId: string }, id: string) {
  return auth.supabase.from("activities").select(activityColumns).eq("id", id).eq("user_id", auth.userId).maybeSingle();
}

export async function GET(_request: Request, context: Context) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  const { id } = await context.params;
  if (!UUID_PATTERN.test(id)) return invalid("활동 ID를 확인해 주세요.");
  const { data, error } = await load(auth, id);
  if (error) return activityError(error);
  if (!data) return missingActivity();
  const [item] = await toActivities(auth.supabase, auth.userId, [data as ActivityRow]);
  return Response.json(item);
}

export async function PATCH(request: Request, context: Context) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  const { id } = await context.params;
  if (!UUID_PATTERN.test(id)) return invalid("활동 ID를 확인해 주세요.");
  const body = await readBody(request);
  if (!body) return invalid("JSON 객체를 보내 주세요.");

  const { data: current, error: loadError } = await load(auth, id);
  if (loadError) return activityError(loadError);
  if (!current) return missingActivity();
  const row = current as ActivityRow;
  const parsed = parseActivity(body, row);
  if (parsed instanceof Response) return parsed;
  if (parsed.columns.related_project_id === id) return invalid("자기 자신을 연결할 수 없습니다.");
  const projectCheck = await checkProject(auth.supabase, auth.userId, parsed.columns.related_project_id);
  if (projectCheck) return projectCheck;
  const files = await resolveFiles(auth.supabase, auth.userId, parsed, row);
  if (files instanceof Response) return files;
  const changes = { ...parsed.columns, ...files };
  if (!Object.keys(changes).length && parsed.awardIds === undefined) return invalid("수정할 항목이 없습니다.");

  let updated = row;
  if (Object.keys(changes).length) {
    const { data, error } = await auth.supabase.from("activities").update(changes)
      .eq("id", id).eq("user_id", auth.userId).select(activityColumns).maybeSingle();
    if (error) return activityError(error);
    if (!data) return missingActivity();
    updated = data as ActivityRow;
  }
  if (parsed.awardIds !== undefined) {
    const linked = await linkAwards(auth.supabase, auth.userId, id, parsed.awardIds);
    if (linked) return linked;
  }
  const [item] = await toActivities(auth.supabase, auth.userId, [updated]);
  return Response.json(item);
}

export async function DELETE(_request: Request, context: Context) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  const { id } = await context.params;
  if (!UUID_PATTERN.test(id)) return invalid("활동 ID를 확인해 주세요.");
  const { data, error } = await auth.supabase.from("activities").delete()
    .eq("id", id).eq("user_id", auth.userId).select("photos, attachments").maybeSingle();
  if (error) return activityError(error);
  if (!data) return missingActivity();
  const paths = [...(data.photos as { path: string }[]), ...(data.attachments as { path: string }[])].map((f) => f.path);
  await removeUnusedFiles(auth.supabase, auth.userId, paths);
  return new Response(null, { status: 204 });
}
