// 포트폴리오 활동(프로젝트·수상·자격증) 공통 로직.
// 사용자 세션 클라이언트로 실행해 RLS(본인 행·본인 폴더만)를 따른다.
import type { SupabaseClient } from "@supabase/supabase-js";
import { jsonError, TERM_PATTERN, UUID_PATTERN } from "@/lib/api/http";
import { invalid } from "@/lib/api/roadmaps";

export const FILE_BUCKET = "portfolio-files";
export const KINDS = ["project", "award", "certificate"] as const;
export type ActivityKind = (typeof KINDS)[number];
export type FileRef = { path: string; caption?: string; name?: string };

export const MAX_PHOTOS = 6;
export const MAX_ATTACHMENTS = 5;
// 배포 환경(Vercel 함수)의 요청 본문 한도(약 4.5MB) 안에서 받는다.
export const MAX_FILE_BYTES = 4 * 1024 * 1024;
export const PHOTO_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
export const ATTACHMENT_TYPES: Record<string, string> = { ...PHOTO_TYPES, "application/pdf": "pdf" };

export const activityFields = `id, kind, term, title, startedOn:started_on, endedOn:ended_on, role, teamSize:team_size,
  achievedOn:achieved_on, organization, awardRank:award_rank, awardType:award_type, relatedProjectId:related_project_id,
  description, link, entryTitle:entry_title, certNumber:cert_number, expiresOn:expires_on,
  photos, attachments, createdAt:created_at, updatedAt:updated_at`;

type Row = { photos: FileRef[]; attachments: FileRef[]; [key: string]: unknown };

/** 사진·첨부의 저장 경로에 1시간짜리 서명 주소를 붙인다. */
export async function withSignedUrls(db: SupabaseClient, rows: Row[]) {
  const paths = rows.flatMap((r) => [...(r.photos ?? []), ...(r.attachments ?? [])].map((f) => f.path));
  const urls = new Map<string, string>();
  if (paths.length) {
    const { data, error } = await db.storage.from(FILE_BUCKET).createSignedUrls(paths, 3600);
    if (error) console.error("[activities] signed urls failed:", error.message);
    for (const item of data ?? []) if (item.path && item.signedUrl) urls.set(item.path, item.signedUrl);
  }
  const sign = (f: FileRef) => ({ ...f, url: urls.get(f.path) ?? null });
  return rows.map((r) => ({ ...r, photos: (r.photos ?? []).map(sign), attachments: (r.attachments ?? []).map(sign) }));
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const text = (v: unknown, max: number, label: string): string | null | Response => {
  if (v === undefined || v === null || v === "") return null;
  if (typeof v !== "string" || v.trim().length > max) return invalid(`${label}은(는) ${max}자 이내로 입력해 주세요.`);
  return v.trim() || null;
};

/** 요청 본문을 DB 칸으로 바꾼다. creating 이면 kind·title 이 필수. */
export function toColumns(body: Record<string, unknown>, creating: boolean): Record<string, unknown> | Response {
  const out: Record<string, unknown> = {};
  const has = (key: string) => creating || body[key] !== undefined;

  if (creating) {
    if (!KINDS.includes(body.kind as ActivityKind)) return invalid("kind 는 project, award, certificate 중 하나여야 합니다.");
    out.kind = body.kind;
  } else if (body.kind !== undefined) {
    return invalid("활동 유형은 바꿀 수 없습니다. 삭제 후 다시 추가해 주세요.");
  }
  if (has("title")) {
    if (typeof body.title !== "string" || !body.title.trim() || body.title.trim().length > 100) {
      return invalid("이름은 1~100자로 입력해 주세요.");
    }
    out.title = body.title.trim();
  }
  if (has("term")) {
    const term = body.term ?? null;
    if (term !== null && term !== "" && (typeof term !== "string" || !TERM_PATTERN.test(term))) {
      return invalid("활동 학기는 2026-2 형식이어야 합니다.");
    }
    out.term = term || null;
  }
  for (const [key, column] of [["startedOn", "started_on"], ["endedOn", "ended_on"], ["achievedOn", "achieved_on"], ["expiresOn", "expires_on"]] as const) {
    if (!has(key)) continue;
    const v = body[key] ?? null;
    if (v !== null && v !== "" && (typeof v !== "string" || !DATE.test(v) || Number.isNaN(Date.parse(v)))) {
      return invalid("날짜는 2026-03-01 형식으로 입력해 주세요.");
    }
    out[column] = v || null;
  }
  const texts: [string, string, number, string][] = [
    ["role", "role", 100, "담당 역할"],
    ["teamSize", "team_size", 50, "팀 규모"],
    ["organization", "organization", 100, "기관"],
    ["awardRank", "award_rank", 100, "상명·등급"],
    ["description", "description", 5000, "내용"],
    ["entryTitle", "entry_title", 100, "출품작 이름"],
    ["certNumber", "cert_number", 100, "자격번호"],
  ];
  for (const [key, column, max, label] of texts) {
    if (!has(key)) continue;
    const v = text(body[key], max, label);
    if (v instanceof Response) return v;
    out[column] = v;
  }
  if (has("awardType")) {
    const v = body.awardType ?? null;
    if (v !== null && v !== "" && v !== "team" && v !== "individual") return invalid("수상 구분은 team 또는 individual 입니다.");
    out.award_type = v || null;
  }
  if (has("link")) {
    const v = body.link ?? null;
    if (v === null || v === "") out.link = null;
    else {
      try {
        if (typeof v !== "string" || v.length > 2048 || !["http:", "https:"].includes(new URL(v).protocol)) throw new Error();
        out.link = v;
      } catch {
        return invalid("링크는 http:// 또는 https:// 로 시작하는 주소여야 합니다.");
      }
    }
  }
  if (has("relatedProjectId")) {
    const v = body.relatedProjectId ?? null;
    if (v !== null && v !== "" && (typeof v !== "string" || !UUID_PATTERN.test(v))) return invalid("출품작 ID를 확인해 주세요.");
    out.related_project_id = v || null;
  }
  if (out.started_on && out.ended_on && String(out.ended_on) < String(out.started_on)) {
    return invalid("종료일은 시작일보다 빠를 수 없습니다.");
  }
  if (out.achieved_on && out.expires_on && String(out.expires_on) < String(out.achieved_on)) {
    return invalid("유효 기간은 취득일보다 빠를 수 없습니다.");
  }
  return out;
}

export function activityError(error: { code: string; message?: string }) {
  if (error.code === "23503") return invalid("프로필을 먼저 입력하고, 출품작은 내 프로젝트에서 골라 주세요.");
  if (error.code === "23514") return invalid("입력값을 확인해 주세요(길이, 날짜 순서, 링크 형식, 파일 개수).");
  if (error.code === "42501") return jsonError(403, "forbidden", "활동에 접근할 권한이 없습니다.");
  console.error("[activities] query failed:", error.code);
  return jsonError(500, "internal", "활동을 처리하지 못했습니다.");
}

export const missingActivity = () => jsonError(404, "not_found", "활동을 찾을 수 없습니다.");

// 프로젝트 ↔ 수상 연결. 관계의 기준은 수상의 related_project_id 다(수상 하나는 프로젝트 최대 하나).
// 프로젝트 쪽에서는 awardIds 로 여러 수상을 한 번에 연결·해제한다.
//   - 생략: 기존 연결 유지, []: 전부 해제, [id...]: 이 목록만 연결(목록에 없던 기존 연결은 해제)
//   - 다른 프로젝트에 연결돼 있던 수상은 이 프로젝트로 옮겨진다.
export function parseAwardIds(body: Record<string, unknown>): string[] | undefined | Response {
  if (body.awardIds === undefined) return undefined;
  const ids = body.awardIds;
  if (!Array.isArray(ids) || ids.length > 50 || !ids.every((v) => typeof v === "string" && UUID_PATTERN.test(v)) ||
    new Set(ids).size !== ids.length) {
    return invalid("awardIds 는 중복 없는 수상 활동 ID 배열이어야 합니다.");
  }
  return ids as string[];
}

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
    const { error } = await db.from("activities").update({ related_project_id: projectId })
      .eq("user_id", userId).in("id", awardIds);
    if (error) return activityError(error);
  }
  return null;
}

// 프로젝트 항목에 awardIds(연결된 수상 ID 목록)를 붙인다. rows 에 없는 수상은 DB 에서 찾는다.
export async function withAwardIds<T extends { id: string; kind: string; relatedProjectId?: string | null }>(
  db: SupabaseClient,
  userId: string,
  items: T[],
  allLoaded = false,
): Promise<(T & { awardIds?: string[] })[]> {
  const projectIds = items.filter((i) => i.kind === "project").map((i) => i.id);
  if (!projectIds.length) return items;
  let awards: { id: string; relatedProjectId: string | null }[];
  if (allLoaded) {
    awards = items.filter((i) => i.kind === "award").map((i) => ({ id: i.id, relatedProjectId: i.relatedProjectId ?? null }));
  } else {
    const { data, error } = await db.from("activities").select("id, relatedProjectId:related_project_id")
      .eq("user_id", userId).eq("kind", "award").in("related_project_id", projectIds).order("created_at");
    if (error) console.error("[activities] award lookup failed:", error.code);
    awards = (data ?? []) as { id: string; relatedProjectId: string | null }[];
  }
  return items.map((i) =>
    i.kind === "project" ? { ...i, awardIds: awards.filter((a) => a.relatedProjectId === i.id).map((a) => a.id) } : i,
  );
}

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
