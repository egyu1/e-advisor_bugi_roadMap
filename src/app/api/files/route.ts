// POST /api/files  포트폴리오 사진·첨부 파일 올리기(multipart: file)
//   허용 형식: JPG, PNG, WEBP(사진·첨부), PDF(첨부만). 파일당 4MB, 한 사람당 파일 100개까지.
//   응답 201: { fileId, fileName, contentType, size, url, urlExpiresIn }
//     url 은 본인 열람용 임시 주소(1시간). 외부 공유용 주소는 만들지 않으며 PDF 에도 파일 주소를 넣지 않는다.
//   올린 파일은 활동의 images[].fileId 또는 attachmentId 로 연결한다. 연결하지 않은 파일도 DELETE 전까지 남는다.
//   저장 위치: portfolio-files/{user_id}/files/{fileId} (비공개 버킷, 본인 폴더만 RLS 로 허용)
import { randomUUID } from "node:crypto";
import { requireUser } from "@/lib/auth";
import { jsonError } from "@/lib/api/http";
import { invalid } from "@/lib/api/roadmaps";
import {
  FILE_BUCKET, FILE_TYPES, filePath, MAX_FILE_BYTES, MAX_FILES_PER_USER, SIGNED_URL_SECONDS, sniffType,
} from "@/lib/api/activities";

export async function POST(request: Request) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return invalid("파일을 multipart/form-data 로 보내 주세요.");
  }
  const file = form.get("file");
  if (!(file instanceof File)) return invalid("file 이 필요합니다.");
  if (file.size === 0 || file.size > MAX_FILE_BYTES) return invalid("파일은 4MB 이하만 올릴 수 있습니다.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const contentType = sniffType(bytes);
  if (!contentType || !FILE_TYPES[contentType]) return invalid("JPG, PNG, WEBP, PDF 파일만 올릴 수 있습니다.");

  const db = auth.supabase.storage.from(FILE_BUCKET);
  const { data: existing, error: listError } = await db.list(`${auth.userId}/files`, { limit: MAX_FILES_PER_USER + 1 });
  if (listError) console.error("[files] list failed:", listError.message);
  if ((existing?.length ?? 0) >= MAX_FILES_PER_USER) {
    return jsonError(422, "invalid_input", `파일은 한 사람당 ${MAX_FILES_PER_USER}개까지 올릴 수 있습니다. 쓰지 않는 파일을 지워 주세요.`);
  }

  const fileId = `${randomUUID()}.${FILE_TYPES[contentType]}`;
  const path = filePath(auth.userId, fileId);
  const fileName = file.name.replace(/[\\/\u0000-\u001f]/g, "").slice(0, 100) || fileId;
  const { error: uploadError } = await db.upload(path, bytes, { contentType, upsert: false, metadata: { name: fileName } });
  if (uploadError) {
    console.error("[files] upload failed:", uploadError.message);
    return invalid("파일을 올리지 못했습니다. 형식과 크기를 확인해 주세요.");
  }
  const { data: signed } = await db.createSignedUrl(path, SIGNED_URL_SECONDS);
  return Response.json(
    { fileId, fileName, contentType, size: file.size, url: signed?.signedUrl ?? null, urlExpiresIn: SIGNED_URL_SECONDS },
    { status: 201 },
  );
}
