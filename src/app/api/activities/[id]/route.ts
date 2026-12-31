// PATCH  /api/activities/{id}  활동 수정(보낸 칸만 바뀜, 유형은 변경 불가)
// DELETE /api/activities/{id}  활동 삭제(사진·첨부 파일도 함께 지움)
import { requireUser } from "@/lib/auth";
import { UUID_PATTERN } from "@/lib/api/http";
import { invalid, readBody } from "@/lib/api/roadmaps";
import {
  activityError, activityFields, FILE_BUCKET, missingActivity, toColumns, withSignedUrls, type FileRef,
} from "@/lib/api/activities";

type Context = RouteContext<"/api/activities/[id]">;

export async function PATCH(request: Request, context: Context) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  const { id } = await context.params;
  if (!UUID_PATTERN.test(id)) return invalid("활동 ID를 확인해 주세요.");
  const body = await readBody(request);
  if (!body) return invalid("JSON 객체를 보내 주세요.");
  const columns = toColumns(body, false);
  if (columns instanceof Response) return columns;
  if (!Object.keys(columns).length) return invalid("수정할 항목이 없습니다.");
  if (columns.related_project_id === id) return invalid("자기 자신을 출품작으로 연결할 수 없습니다.");
  const { data, error } = await auth.supabase.from("activities").update(columns)
    .eq("id", id).eq("user_id", auth.userId).select(activityFields).maybeSingle();
  if (error) return activityError(error);
  if (!data) return missingActivity();
  const [item] = await withSignedUrls(auth.supabase, [data as never]);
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
  const paths = [...(data.photos as FileRef[]), ...(data.attachments as FileRef[])].map((f) => f.path);
  if (paths.length) {
    const { error: removeError } = await auth.supabase.storage.from(FILE_BUCKET).remove(paths);
    // 행은 이미 지웠으므로 파일 삭제 실패는 기록만 남긴다(본인 폴더라 남이 볼 수는 없음).
    if (removeError) console.error("[activities] file cleanup failed:", removeError.message);
  }
  return new Response(null, { status: 204 });
}
