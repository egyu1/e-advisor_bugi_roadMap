// 포트폴리오 활동(프로젝트·수상·자격증) 공통 로직. 요청·응답 이름은 백엔드 API 변경 요청서 6.2를 따른다.
// 사용자 세션 클라이언트로 실행해 RLS(본인 행·본인 폴더만)를 따른다.
//
// 요청서 필드 ↔ DB 칸
//   공통        type(PROJECT|AWARD|CERTIFICATE)=kind, term, title
//   PROJECT     startDate=started_on, endDate=ended_on, role, teamSize=team_size, description, link,
//               images[{fileId,caption,sortOrder}]=photos, attachmentId=attachments[0], awardIds[](수상 쪽 related_project_id)
//   AWARD       awardName=award_rank, awardDate=achieved_on, organizer=organization, awardType(INDIVIDUAL|TEAM)=award_type,
//               description, projectId=related_project_id, entryName=entry_title
//   CERTIFICATE issuer=organization, acquiredDate=achieved_on, expirationDate=expires_on, certificateNumber=cert_number, link
import type { SupabaseClient } from "@supabase/supabase-js";
import { jsonError, TERM_PATTERN, UUID_PATTERN } from "@/lib/api/http";
import { invalid } from "@/lib/api/roadmaps";

export const FILE_BUCKET = "portfolio-files";
export const TYPES = ["PROJECT", "AWARD", "CERTIFICATE"] as const;
export type ActivityType = (typeof TYPES)[number];
type Kind = "project" | "award" | "certificate";
export const kindOf = (type: ActivityType) => type.toLowerCase() as Kind;
export const typeOf = (kind: string) => kind.toUpperCase() as ActivityType;

/** DB 에 저장하는 파일 참조. path 는 portfolio-files 버킷 안의 경로({user_id}/files/{fileId}). */
export type FileRef = { path: string; caption?: string; name?: string };

export const MAX_PHOTOS = 6;
// 배포 환경(Vercel 함수)의 요청 본문 한도(약 4.5MB) 안에서 받는다.
export const MAX_FILE_BYTES = 4 * 1024 * 1024;
export const MAX_FILES_PER_USER = 100;
export const FILE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf",
};
export const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
export const FILE_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|pdf)$/;
export const SIGNED_URL_SECONDS = 3600;

export const filePath = (userId: string, fileId: string) => `${userId}/files/${fileId}`;
/** 저장 경로의 마지막 부분이 fileId 다(이전 형식 경로도 같은 규칙). */
export const fileIdOf = (path: string) => path.slice(path.lastIndexOf("/") + 1);
export const contentTypeOf = (fileId: string) =>
  Object.entries(FILE_TYPES).find(([, ext]) => fileId.endsWith(`.${ext}`))?.[0] ?? "application/octet-stream";

export const activityColumns = `id, kind, term, title, started_on, ended_on, role, team_size, achieved_on, organization,
  award_rank, award_type, related_project_id, description, link, entry_title, cert_number, expires_on,
  photos, attachments, created_at, updated_at`;

export type ActivityRow = {
  id: string; kind: Kind; term: string | null; title: string;
  started_on: string | null; ended_on: string | null; role: string | null; team_size: string | null;
  achieved_on: string | null; organization: string | null; award_rank: string | null; award_type: string | null;
  related_project_id: string | null; description: string | null; link: string | null;
  entry_title: string | null; cert_number: string | null; expires_on: string | null;
  photos: FileRef[]; attachments: FileRef[]; created_at: string; updated_at: string;
};

/** 파일 경로마다 본인 열람용 1시간 서명 주소를 만든다. */
export async function signedUrls(db: SupabaseClient, paths: string[]) {
  const urls = new Map<string, string>();
  if (!paths.length) return urls;
  const { data, error } = await db.storage.from(FILE_BUCKET).createSignedUrls(paths, SIGNED_URL_SECONDS);
  if (error) console.error("[activities] signed urls failed:", error.message);
  for (const item of data ?? []) if (item.path && item.signedUrl) urls.set(item.path, item.signedUrl);
  return urls;
}

/** DB 행을 요청서 형식으로. 유형에 해당하는 필드만 담는다. */
export function toActivity(row: ActivityRow, urls: Map<string, string>, awardIds: string[] = []) {
  const base = {
    id: row.id, type: typeOf(row.kind), term: row.term, title: row.title,
    createdAt: row.created_at, updatedAt: row.updated_at,
  };
  if (row.kind === "project") {
    const attachment = row.attachments?.[0];
    return {
      ...base,
      startDate: row.started_on, endDate: row.ended_on, role: row.role, teamSize: row.team_size,
      description: row.description, link: row.link,
      images: (row.photos ?? []).map((p, i) => ({
        fileId: fileIdOf(p.path), caption: p.caption || null, sortOrder: i, url: urls.get(p.path) ?? null,
      })),
      attachmentId: attachment ? fileIdOf(attachment.path) : null,
      attachment: attachment
        ? { fileId: fileIdOf(attachment.path), fileName: attachment.name ?? fileIdOf(attachment.path), url: urls.get(attachment.path) ?? null }
        : null,
      awardIds,
    };
  }
  if (row.kind === "award") {
    return {
      ...base,
      awardName: row.award_rank, awardDate: row.achieved_on, organizer: row.organization,
      awardType: row.award_type ? row.award_type.toUpperCase() : null, description: row.description,
      projectId: row.related_project_id, entryName: row.entry_title,
    };
  }
  return {
    ...base,
    issuer: row.organization, acquiredDate: row.achieved_on, expirationDate: row.expires_on,
    certificateNumber: row.cert_number, link: row.link,
  };
}

/** 여러 행을 응답 형식으로: 서명 주소와 프로젝트의 awardIds 를 붙인다. */
export async function toActivities(db: SupabaseClient, userId: string, rows: ActivityRow[]) {
  const paths = rows.flatMap((r) => [...(r.photos ?? []), ...(r.attachments ?? [])].map((f) => f.path));
  const projectIds = rows.filter((r) => r.kind === "project").map((r) => r.id);
  const [urls, awardsRes] = await Promise.all([
    signedUrls(db, paths),
    projectIds.length
      ? db.from("activities").select("id, related_project_id").eq("user_id", userId).eq("kind", "award")
        .in("related_project_id", projectIds).order("created_at")
      : null,
  ]);
  if (awardsRes?.error) console.error("[activities] award lookup failed:", awardsRes.error.code);
  const awards = (awardsRes?.data ?? []) as { id: string; related_project_id: string }[];
  return rows.map((r) => toActivity(r, urls, awards.filter((a) => a.related_project_id === r.id).map((a) => a.id)));
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

// 유형별 필드: [요청 이름, DB 칸, 종류, 최대 길이, 표시 이름, 필수]
type FieldSpec = [string, string, "text" | "date" | "link", number, string, boolean];
const FIELDS: Record<ActivityType, FieldSpec[]> = {
  PROJECT: [
    ["startDate", "started_on", "date", 0, "시작일", true],
    ["endDate", "ended_on", "date", 0, "종료일", true],
    ["role", "role", "text", 100, "담당 역할", true],
    ["teamSize", "team_size", "text", 50, "팀 인원", true],
    ["description", "description", "text", 5000, "주요 기여와 개선 과정", true],
    ["link", "link", "link", 2048, "결과물 링크", false],
  ],
  AWARD: [
    ["awardName", "award_rank", "text", 100, "상명·등급", true],
    ["awardDate", "achieved_on", "date", 0, "수상일", true],
    ["organizer", "organization", "text", 100, "주최 기관", true],
    ["description", "description", "text", 5000, "수상 내용", true],
    ["entryName", "entry_title", "text", 100, "출품작명", false],
  ],
  CERTIFICATE: [
    ["issuer", "organization", "text", 100, "발급 기관", true],
    ["acquiredDate", "achieved_on", "date", 0, "취득일", true],
    ["expirationDate", "expires_on", "date", 0, "만료일", false],
    ["certificateNumber", "cert_number", "text", 100, "자격번호", false],
    ["link", "link", "link", 2048, "증빙 링크", false],
  ],
};

export type ParsedActivity = {
  type: ActivityType;
  columns: Record<string, unknown>;
  images?: { fileId: string; caption: string }[];
  attachmentId?: string | null;
  awardIds?: string[];
};

const empty = (v: unknown) => v === undefined || v === null || (typeof v === "string" && !v.trim());

/**
 * 요청 본문을 검사해 DB 칸으로 바꾼다.
 * 만들 때(current 없음)는 유형별 필수 필드를 모두 받고, 수정할 때는 보낸 필드만 바꾸되 필수 필드를 비울 수 없다.
 */
export function parseActivity(body: Record<string, unknown>, current?: ActivityRow): ParsedActivity | Response {
  const creating = !current;
  let type: ActivityType;
  if (creating) {
    if (!TYPES.includes(body.type as ActivityType)) return invalid("type 은 PROJECT, AWARD, CERTIFICATE 중 하나여야 합니다.");
    type = body.type as ActivityType;
  } else {
    type = typeOf(current.kind);
    if (body.type !== undefined && body.type !== type) return invalid("활동 유형은 바꿀 수 없습니다. 삭제 후 다시 추가해 주세요.");
  }
  const columns: Record<string, unknown> = creating ? { kind: kindOf(type) } : {};
  const has = (key: string) => creating || body[key] !== undefined;
  const missing: string[] = [];

  if (has("title")) {
    if (typeof body.title !== "string" || !body.title.trim()) missing.push("title");
    else if (body.title.trim().length > 100) {
      return jsonError(422, "invalid_input", "활동명은 100자 이내로 입력해 주세요.", { field: "title" });
    } else columns.title = body.title.trim();
  }
  if (has("term")) {
    if (empty(body.term)) missing.push("term");
    else if (typeof body.term !== "string" || !TERM_PATTERN.test(body.term)) {
      return jsonError(422, "invalid_input", "활동 학기는 2026-2 형식이어야 합니다.", { field: "term" });
    } else columns.term = body.term;
  }

  for (const [key, column, kind, max, label, required] of FIELDS[type]) {
    if (!has(key)) continue;
    const v = body[key];
    if (empty(v)) {
      if (required) missing.push(key);
      else columns[column] = null;
      continue;
    }
    if (typeof v !== "string") return jsonError(422, "invalid_input", `${label}을(를) 문자열로 보내 주세요.`, { field: key });
    const value = v.trim();
    if (kind === "date" && (!DATE.test(value) || Number.isNaN(Date.parse(value)))) {
      return jsonError(422, "invalid_input", `${label}은(는) 2026-03-01 형식으로 입력해 주세요.`, { field: key });
    }
    if (kind === "text" && value.length > max) {
      return jsonError(422, "invalid_input", `${label}은(는) ${max}자 이내로 입력해 주세요.`, { field: key });
    }
    if (kind === "link") {
      try {
        if (value.length > max || !["http:", "https:"].includes(new URL(value).protocol)) throw new Error();
      } catch {
        return jsonError(422, "invalid_input", `${label}은(는) http:// 또는 https:// 로 시작하는 주소여야 합니다.`, { field: key });
      }
    }
    columns[column] = value;
  }

  if (type === "AWARD") {
    if (has("awardType")) {
      const v = typeof body.awardType === "string" ? body.awardType.toUpperCase() : body.awardType;
      if (empty(v)) missing.push("awardType");
      else if (v !== "INDIVIDUAL" && v !== "TEAM") {
        return jsonError(422, "invalid_input", "awardType 은 INDIVIDUAL 또는 TEAM 입니다.", { field: "awardType" });
      } else columns.award_type = (v as string).toLowerCase();
    }
    // 연결 프로젝트와 직접 입력한 출품작명은 둘 중 하나만 쓴다
    if (has("projectId")) {
      const v = body.projectId ?? null;
      if (v !== null && (typeof v !== "string" || !UUID_PATTERN.test(v))) {
        return jsonError(422, "invalid_input", "projectId 를 확인해 주세요.", { field: "projectId" });
      }
      columns.related_project_id = v;
    }
    if (columns.related_project_id && columns.entry_title) {
      return jsonError(422, "invalid_input", "연결 프로젝트(projectId)와 출품작명(entryName)은 하나만 입력해 주세요.");
    }
    if (columns.related_project_id) columns.entry_title = null;
    else if (columns.entry_title) columns.related_project_id = null;
  }

  if (missing.length) {
    return jsonError(422, "invalid_input", "필수 항목을 입력해 주세요.", { requiredFields: missing });
  }

  const start = (columns.started_on ?? current?.started_on) as string | null | undefined;
  const end = (columns.ended_on ?? current?.ended_on) as string | null | undefined;
  if (start && end && end < start) return jsonError(422, "invalid_input", "종료일은 시작일보다 빠를 수 없습니다.", { field: "endDate" });
  const acquired = (columns.achieved_on ?? current?.achieved_on) as string | null | undefined;
  const expires = ("expires_on" in columns ? columns.expires_on : current?.expires_on) as string | null | undefined;
  if (type === "CERTIFICATE" && acquired && expires && expires < acquired) {
    return jsonError(422, "invalid_input", "만료일은 취득일보다 빠를 수 없습니다.", { field: "expirationDate" });
  }

  const parsed: ParsedActivity = { type, columns };
  if (type === "PROJECT") {
    if (body.images !== undefined) {
      const images = body.images;
      if (!Array.isArray(images) || images.length > MAX_PHOTOS) {
        return jsonError(422, "invalid_input", `images 는 최대 ${MAX_PHOTOS}장까지 배열로 보내 주세요.`, { field: "images" });
      }
      const list: { fileId: string; caption: string; sortOrder: number }[] = [];
      for (const [i, img] of images.entries()) {
        const o = (typeof img === "object" && img !== null ? img : {}) as Record<string, unknown>;
        if (typeof o.fileId !== "string" || !FILE_ID_PATTERN.test(o.fileId)) {
          return jsonError(422, "invalid_input", "images[].fileId 를 확인해 주세요.", { field: "images" });
        }
        if (o.caption !== undefined && o.caption !== null && (typeof o.caption !== "string" || o.caption.trim().length > 100)) {
          return jsonError(422, "invalid_input", "사진 설명은 100자 이내로 입력해 주세요.", { field: "images" });
        }
        if (o.sortOrder !== undefined && o.sortOrder !== null && !Number.isInteger(o.sortOrder)) {
          return jsonError(422, "invalid_input", "images[].sortOrder 는 정수여야 합니다.", { field: "images" });
        }
        list.push({ fileId: o.fileId, caption: typeof o.caption === "string" ? o.caption.trim() : "", sortOrder: (o.sortOrder as number) ?? i });
      }
      if (new Set(list.map((l) => l.fileId)).size !== list.length) {
        return jsonError(422, "invalid_input", "같은 사진을 두 번 넣을 수 없습니다.", { field: "images" });
      }
      parsed.images = list.sort((a, b) => a.sortOrder - b.sortOrder).map(({ fileId, caption }) => ({ fileId, caption }));
    }
    if (body.attachmentId !== undefined) {
      const v = body.attachmentId;
      if (v !== null && (typeof v !== "string" || !FILE_ID_PATTERN.test(v))) {
        return jsonError(422, "invalid_input", "attachmentId 를 확인해 주세요.", { field: "attachmentId" });
      }
      parsed.attachmentId = v as string | null;
    }
    if (body.awardIds !== undefined) {
      const ids = body.awardIds;
      if (!Array.isArray(ids) || ids.length > 50 || !ids.every((v) => typeof v === "string" && UUID_PATTERN.test(v)) ||
        new Set(ids).size !== ids.length) {
        return jsonError(422, "invalid_input", "awardIds 는 중복 없는 수상 활동 ID 배열이어야 합니다.", { field: "awardIds" });
      }
      parsed.awardIds = ids as string[];
    }
  } else {
    for (const key of ["images", "attachmentId", "awardIds"]) {
      if (body[key] !== undefined) return jsonError(422, "invalid_input", `${key} 는 PROJECT 에만 쓸 수 있습니다.`, { field: key });
    }
  }
  return parsed;
}

/**
 * images·attachmentId 의 fileId 가 내 파일인지 확인하고 DB 에 저장할 참조로 바꾼다.
 * 기존 활동에 이미 있던 파일(이전 형식 경로 포함)은 그 경로를 그대로 쓴다.
 */
export async function resolveFiles(
  db: SupabaseClient, userId: string, parsed: ParsedActivity, current?: ActivityRow,
): Promise<Record<string, FileRef[]> | Response> {
  const known = new Map<string, FileRef>();
  for (const f of [...(current?.photos ?? []), ...(current?.attachments ?? [])]) known.set(fileIdOf(f.path), f);
  const ids = [...(parsed.images ?? []).map((i) => i.fileId), ...(parsed.attachmentId ? [parsed.attachmentId] : [])];
  const info = new Map<string, FileRef>();
  for (const fileId of new Set(ids)) {
    const existing = known.get(fileId);
    if (existing) {
      info.set(fileId, existing);
      continue;
    }
    const meta = await fileInfo(db, userId, fileId);
    if (!meta) return jsonError(422, "invalid_input", "찾을 수 없는 파일이 있습니다. /api/files 로 먼저 올려 주세요.", { fileId });
    info.set(fileId, { path: filePath(userId, fileId), name: meta.fileName });
  }
  const out: Record<string, FileRef[]> = {};
  if (parsed.images) {
    const bad = parsed.images.filter((i) => !IMAGE_TYPES.has(contentTypeOf(i.fileId)));
    if (bad.length) return jsonError(422, "invalid_input", "사진에는 JPG, PNG, WEBP 파일만 넣을 수 있습니다.", { fileIds: bad.map((b) => b.fileId) });
    out.photos = parsed.images.map((i) => ({ path: info.get(i.fileId)!.path, caption: i.caption }));
  }
  if (parsed.attachmentId !== undefined) {
    const f = parsed.attachmentId ? info.get(parsed.attachmentId)! : null;
    out.attachments = f ? [{ path: f.path, name: f.name ?? parsed.attachmentId! }] : [];
  }
  return out;
}

/** 내 파일 정보(없으면 null). 원래 파일 이름은 올릴 때 저장한 메타데이터에서 읽는다. */
export async function fileInfo(db: SupabaseClient, userId: string, fileId: string) {
  if (!FILE_ID_PATTERN.test(fileId)) return null;
  const { data, error } = await db.storage.from(FILE_BUCKET).info(filePath(userId, fileId));
  if (error || !data) return null;
  const meta = (data as { metadata?: Record<string, unknown> | null }).metadata ?? {};
  const userMeta = (meta.name ? meta : ((data as { userMetadata?: Record<string, unknown> | null }).userMetadata ?? {})) as Record<string, unknown>;
  return {
    fileId,
    fileName: typeof userMeta.name === "string" && userMeta.name ? userMeta.name : fileId,
    contentType: contentTypeOf(fileId),
    size: typeof data.size === "number" ? data.size : null,
  };
}

/** 프로젝트에 수상 연결. 생략(undefined)은 그대로, []는 전부 해제, 목록은 그 수상만 연결(다른 프로젝트에서 옮겨 옴). */
export async function linkAwards(db: SupabaseClient, userId: string, projectId: string, awardIds: string[]) {
  if (awardIds.length) {
    const { data, error } = await db.from("activities").select("id, kind").eq("user_id", userId).in("id", awardIds);
    if (error) return activityError(error);
    const found = new Map(data.map((r) => [r.id as string, r.kind as string]));
    const bad = awardIds.filter((id) => found.get(id) !== "award");
    if (bad.length) return jsonError(422, "invalid_input", "내 수상 활동만 연결할 수 있습니다.", { awardIds: bad });
  }
  let clear = db.from("activities").update({ related_project_id: null })
    .eq("user_id", userId).eq("related_project_id", projectId);
  if (awardIds.length) clear = clear.not("id", "in", `(${awardIds.join(",")})`);
  const { error: clearError } = await clear;
  if (clearError) return activityError(clearError);
  if (awardIds.length) {
    const { error } = await db.from("activities").update({ related_project_id: projectId, entry_title: null })
      .eq("user_id", userId).in("id", awardIds);
    if (error) return activityError(error);
  }
  return null;
}

/** 수상의 projectId 가 내 프로젝트인지 확인한다. */
export async function checkProject(db: SupabaseClient, userId: string, projectId: unknown) {
  if (typeof projectId !== "string") return null;
  const { data, error } = await db.from("activities").select("kind").eq("id", projectId).eq("user_id", userId).maybeSingle();
  if (error) return activityError(error);
  if (data?.kind !== "project") return jsonError(422, "invalid_input", "연결 프로젝트는 내 프로젝트에서 골라 주세요.", { field: "projectId" });
  return null;
}

/** 이 파일들 가운데 내 다른 활동이 쓰지 않는 것만 저장소에서 지운다. */
export async function removeUnusedFiles(db: SupabaseClient, userId: string, paths: string[]) {
  if (!paths.length) return;
  const { data, error } = await db.from("activities").select("photos, attachments").eq("user_id", userId);
  if (error) {
    console.error("[activities] file usage check failed:", error.code);
    return;
  }
  const used = new Set(data.flatMap((r) => [...(r.photos as FileRef[]), ...(r.attachments as FileRef[])].map((f) => f.path)));
  const unused = paths.filter((p) => !used.has(p));
  if (!unused.length) return;
  const { error: removeError } = await db.storage.from(FILE_BUCKET).remove(unused);
  if (removeError) console.error("[activities] file cleanup failed:", removeError.message);
}

export function activityError(error: { code: string; message?: string }) {
  if (error.code === "23503") return invalid("프로필을 먼저 입력하고, 연결 프로젝트는 내 프로젝트에서 골라 주세요.");
  if (error.code === "23514") return invalid("입력값을 확인해 주세요(길이, 날짜 순서, 링크 형식, 파일 개수).");
  if (error.code === "42501") return jsonError(403, "forbidden", "활동에 접근할 권한이 없습니다.");
  console.error("[activities] query failed:", error.code);
  return jsonError(500, "internal", "활동을 처리하지 못했습니다.");
}

export const missingActivity = () => jsonError(404, "not_found", "활동을 찾을 수 없습니다.");

/** 파일 앞부분으로 실제 형식을 확인한다(브라우저가 알려 준 형식만 믿지 않음). */
export function sniffType(bytes: Uint8Array): string | null {
  const starts = (...sig: number[]) => sig.every((b, i) => bytes[i] === b);
  if (starts(0xff, 0xd8, 0xff)) return "image/jpeg";
  if (starts(0x89, 0x50, 0x4e, 0x47)) return "image/png";
  if (starts(0x52, 0x49, 0x46, 0x46) && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) {
    return "image/webp";
  }
  if (starts(0x25, 0x50, 0x44, 0x46)) return "application/pdf";
  return null;
}
