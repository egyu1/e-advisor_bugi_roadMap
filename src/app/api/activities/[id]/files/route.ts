// POST   /api/activities/{id}/files   multipart: file, type=photo|attachment, caption?
//   사진(jpg·png·webp)은 최대 6장, 첨부(사진·PDF)는 최대 5개, 파일당 4MB.
//   파일은 portfolio-files/{user_id}/{activity_id}/{임의이름} 에 저장한다(비공개 버킷).
// DELETE /api/activities/{id}/files?path=...   파일 하나 삭제
import { randomUUID } from "node:crypto";
import { requireUser } from "@/lib/auth";
import { UUID_PATTERN } from "@/lib/api/http";
import { invalid } from "@/lib/api/roadmaps";
import {
  activityError, activityFields, ATTACHMENT_TYPES, FILE_BUCKET, MAX_ATTACHMENTS, MAX_FILE_BYTES, MAX_PHOTOS,
  missingActivity, PHOTO_TYPES, sniffType, withSignedUrls, type FileRef,
} from "@/lib/api/activities";

type Context = RouteContext<"/api/activities/[id]/files">;

async function load(auth: Exclude<Awaited<ReturnType<typeof requireUser>>, Response>, id: string) {
  return auth.supabase.from("activities").select("id, photos, attachments")
    .eq("id", id).eq("user_id", auth.userId).maybeSingle();
}

export async function POST(request: Request, context: Context) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  const { id } = await context.params;
  if (!UUID_PATTERN.test(id)) return invalid("활동 ID를 확인해 주세요.");

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return invalid("파일을 multipart/form-data 로 보내 주세요.");
  }
  const file = form.get("file");
  const type = form.get("type");
  const caption = String(form.get("caption") ?? "").trim();
  if (!(file instanceof File)) return invalid("file 이 필요합니다.");
  if (type !== "photo" && type !== "attachment") return invalid("type 은 photo 또는 attachment 여야 합니다.");
  if (caption.length > 100) return invalid("사진 설명은 100자 이내로 입력해 주세요.");
  if (file.size === 0 || file.size > MAX_FILE_BYTES) return invalid("파일은 4MB 이하만 올릴 수 있습니다.");

  const bytes = new Uint8Array(await file.arrayBuffer());
  const actual = sniffType(bytes);
  const allowed = type === "photo" ? PHOTO_TYPES : ATTACHMENT_TYPES;
  if (!actual || !allowed[actual]) {
    return invalid(type === "photo" ? "사진은 JPG, PNG, WEBP 만 올릴 수 있습니다." : "첨부는 PDF 또는 사진만 올릴 수 있습니다.");
  }

  const { data: row, error: loadError } = await load(auth, id);
  if (loadError) return activityError(loadError);
  if (!row) return missingActivity();
  const list = (type === "photo" ? row.photos : row.attachments) as FileRef[];
  if (list.length >= (type === "photo" ? MAX_PHOTOS : MAX_ATTACHMENTS)) {
    return invalid(type === "photo" ? `사진은 최대 ${MAX_PHOTOS}장입니다.` : `첨부는 최대 ${MAX_ATTACHMENTS}개입니다.`);
  }

  const path = `${auth.userId}/${id}/${randomUUID()}.${allowed[actual]}`;
  const { error: uploadError } = await auth.supabase.storage.from(FILE_BUCKET)
    .upload(path, bytes, { contentType: actual, upsert: false });
  if (uploadError) {
    console.error("[activities/files] upload failed:", uploadError.message);
    return invalid("파일을 올리지 못했습니다. 형식과 크기를 확인해 주세요.");
  }
  const name = file.name.replace(/[\\/\u0000-\u001f]/g, "").slice(0, 100) || `파일.${allowed[actual]}`;
  const entry: FileRef = type === "photo" ? { path, caption } : { path, name };
  const column = type === "photo" ? "photos" : "attachments";
  // 읽은 뒤 다른 요청이 목록을 바꿨다면 덮어쓰지 않도록 이전 값과 같을 때만 갱신한다.
  const { data, error } = await auth.supabase.from("activities").update({ [column]: [...list, entry] })
    .eq("id", id).eq("user_id", auth.userId).eq(column, JSON.stringify(list))
    .select(activityFields).maybeSingle();
  if (error || !data) {
    await auth.supabase.storage.from(FILE_BUCKET).remove([path]);
    if (error) return activityError(error);
    return invalid("동시에 다른 파일이 올라갔습니다. 다시 시도해 주세요.");
  }
  const [item] = await withSignedUrls(auth.supabase, [data as never]);
  return Response.json(item, { status: 201 });
}

export async function DELETE(request: Request, context: Context) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  const { id } = await context.params;
  if (!UUID_PATTERN.test(id)) return invalid("활동 ID를 확인해 주세요.");
  const path = new URL(request.url).searchParams.get("path") ?? "";
  if (!path.startsWith(`${auth.userId}/${id}/`)) return invalid("삭제할 파일 경로를 확인해 주세요.");

  const { data: row, error: loadError } = await load(auth, id);
  if (loadError) return activityError(loadError);
  if (!row) return missingActivity();
  const photos = (row.photos as FileRef[]).filter((f) => f.path !== path);
  const attachments = (row.attachments as FileRef[]).filter((f) => f.path !== path);
  if (photos.length === row.photos.length && attachments.length === row.attachments.length) {
    return invalid("이 활동에 없는 파일입니다.");
  }
  const { data, error } = await auth.supabase.from("activities").update({ photos, attachments })
    .eq("id", id).eq("user_id", auth.userId).select(activityFields).maybeSingle();
  if (error) return activityError(error);
  if (!data) return missingActivity();
  const { error: removeError } = await auth.supabase.storage.from(FILE_BUCKET).remove([path]);
  if (removeError) console.error("[activities/files] remove failed:", removeError.message);
  const [item] = await withSignedUrls(auth.supabase, [data as never]);
  return Response.json(item);
}
