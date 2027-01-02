// GET    /api/activities/{id}  활동 하나(사진·첨부 서명 주소, 프로젝트면 awardIds 포함)
// PATCH  /api/activities/{id}  활동 수정(보낸 칸만 바뀜, 유형은 변경 불가)
//   photoCaptions: { "<사진 path>": "설명" } 로 이미 올린 사진의 설명만 바꿀 수 있다.
//   awardIds(프로젝트만): 생략하면 기존 연결 유지, [] 이면 전부 해제, 목록을 보내면 그 수상만 연결.
// DELETE /api/activities/{id}  활동 삭제(사진·첨부 파일도 함께 지움)
import { requireUser } from "@/lib/auth";
import { UUID_PATTERN } from "@/lib/api/http";
import { invalid, readBody } from "@/lib/api/roadmaps";
import {
  activityError, activityFields, FILE_BUCKET, linkAwards, missingActivity, parseAwardIds, toColumns, withAwardIds,
  withSignedUrls, type FileRef,
} from "@/lib/api/activities";

type Context = RouteContext<"/api/activities/[id]">;

export async function GET(_request: Request, context: Context) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  const { id } = await context.params;
  if (!UUID_PATTERN.test(id)) return invalid("활동 ID를 확인해 주세요.");
  const { data, error } = await auth.supabase.from("activities").select(activityFields)
    .eq("id", id).eq("user_id", auth.userId).maybeSingle();
  if (error) return activityError(error);
  if (!data) return missingActivity();
  const items = await withSignedUrls(auth.supabase, [data as never]);
  const [item] = await withAwardIds(auth.supabase, auth.userId, items as never);
  return Response.json(item);
}

export async function PATCH(request: Request, context: Context) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  const { id } = await context.params;
  if (!UUID_PATTERN.test(id)) return invalid("활동 ID를 확인해 주세요.");
  const body = await readBody(request);
  if (!body) return invalid("JSON 객체를 보내 주세요.");
  const columns = toColumns(body, false);
  if (columns instanceof Response) return columns;
  // 유효 기간·취득일 중 하나만 바꾸면 저장된 다른 값과 비교한다.
  if (("expires_on" in columns) !== ("achieved_on" in columns) && (columns.expires_on || columns.achieved_on)) {
    const { data: row, error: readError } = await auth.supabase.from("activities").select("achieved_on, expires_on")
      .eq("id", id).eq("user_id", auth.userId).maybeSingle();
    if (readError) return activityError(readError);
    if (!row) return missingActivity();
    const achieved = ("achieved_on" in columns ? columns.achieved_on : row.achieved_on) as string | null;
    const expires = ("expires_on" in columns ? columns.expires_on : row.expires_on) as string | null;
    if (achieved && expires && expires < achieved) return invalid("유효 기간은 취득일보다 빠를 수 없습니다.");
  }
  const captions = body.photoCaptions;
  if (captions !== undefined) {
    if (typeof captions !== "object" || captions === null || Array.isArray(captions) ||
      !Object.values(captions).every((c) => typeof c === "string" && c.trim().length <= 100)) {
      return invalid("사진 설명은 100자 이내로 입력해 주세요.");
    }
    const { data: row, error: readError } = await auth.supabase.from("activities").select("photos")
      .eq("id", id).eq("user_id", auth.userId).maybeSingle();
    if (readError) return activityError(readError);
    if (!row) return missingActivity();
    const map = captions as Record<string, string>;
    columns.photos = (row.photos as FileRef[]).map((p) => (p.path in map ? { ...p, caption: map[p.path].trim() } : p));
  }
  const awardIds = parseAwardIds(body);
  if (awardIds instanceof Response) return awardIds;
  if (!Object.keys(columns).length && awardIds === undefined) return invalid("수정할 항목이 없습니다.");
  if (columns.related_project_id === id) return invalid("자기 자신을 출품작으로 연결할 수 없습니다.");
  // awardIds 는 프로젝트에만: 다른 칸을 바꾸기 전에 유형부터 확인한다
  if (awardIds !== undefined) {
    const { data: row, error: readError } = await auth.supabase.from("activities").select("kind")
      .eq("id", id).eq("user_id", auth.userId).maybeSingle();
    if (readError) return activityError(readError);
    if (!row) return missingActivity();
    if (row.kind !== "project") return invalid("awardIds 는 프로젝트에만 쓸 수 있습니다.");
  }
  const { data, error } = Object.keys(columns).length
    ? await auth.supabase.from("activities").update(columns)
      .eq("id", id).eq("user_id", auth.userId).select(activityFields).maybeSingle()
    : await auth.supabase.from("activities").select(activityFields)
      .eq("id", id).eq("user_id", auth.userId).maybeSingle();
  if (error) return activityError(error);
  if (!data) return missingActivity();
  if (awardIds !== undefined) {
    const linked = await linkAwards(auth.supabase, auth.userId, id, awardIds);
    if (linked) return linked;
  }
  const items = await withSignedUrls(auth.supabase, [data as never]);
  const [item] = await withAwardIds(auth.supabase, auth.userId, items as never);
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
