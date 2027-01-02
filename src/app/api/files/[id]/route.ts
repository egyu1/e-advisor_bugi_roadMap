// GET    /api/files/{id}  내 파일 정보와 새 열람 주소: { fileId, fileName, contentType, size, url, urlExpiresIn }
// DELETE /api/files/{id}  내 파일 삭제. 활동이 아직 쓰고 있으면 409(details.activityIds)로 막는다.
//   먼저 활동의 images·attachmentId 에서 빼고 지운다.
import { requireUser } from "@/lib/auth";
import { jsonError } from "@/lib/api/http";
import { invalid } from "@/lib/api/roadmaps";
import {
  activityError, FILE_BUCKET, FILE_ID_PATTERN, fileInfo, filePath, SIGNED_URL_SECONDS, type FileRef,
} from "@/lib/api/activities";

type Context = RouteContext<"/api/files/[id]">;
const missingFile = () => jsonError(404, "not_found", "파일을 찾을 수 없습니다.");

export async function GET(_request: Request, context: Context) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  const { id } = await context.params;
  if (!FILE_ID_PATTERN.test(id)) return invalid("파일 ID를 확인해 주세요.");
  const info = await fileInfo(auth.supabase, auth.userId, id);
  if (!info) return missingFile();
  const { data } = await auth.supabase.storage.from(FILE_BUCKET).createSignedUrl(filePath(auth.userId, id), SIGNED_URL_SECONDS);
  return Response.json({ ...info, url: data?.signedUrl ?? null, urlExpiresIn: SIGNED_URL_SECONDS });
}

export async function DELETE(_request: Request, context: Context) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  const { id } = await context.params;
  if (!FILE_ID_PATTERN.test(id)) return invalid("파일 ID를 확인해 주세요.");
  const path = filePath(auth.userId, id);
  if (!(await fileInfo(auth.supabase, auth.userId, id))) return missingFile();

  const { data, error } = await auth.supabase.from("activities").select("id, photos, attachments").eq("user_id", auth.userId);
  if (error) return activityError(error);
  const using = data
    .filter((r) => [...(r.photos as FileRef[]), ...(r.attachments as FileRef[])].some((f) => f.path === path))
    .map((r) => r.id as string);
  if (using.length) {
    return jsonError(409, "conflict", "활동에서 쓰고 있는 파일입니다. 활동에서 먼저 빼 주세요.", { activityIds: using });
  }
  const { error: removeError } = await auth.supabase.storage.from(FILE_BUCKET).remove([path]);
  if (removeError) {
    console.error("[files] remove failed:", removeError.message);
    return jsonError(500, "internal", "파일을 지우지 못했습니다.");
  }
  return new Response(null, { status: 204 });
}
