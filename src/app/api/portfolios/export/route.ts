// POST /api/portfolios/export  최종 편집 내용을 반영한 A4 포트폴리오 PDF(요청서 6.5). 활동 원본은 바꾸지 않는다.
//   { title?, purpose?, targetJobId?, intro?,
//     items: [{ activityId, summary?, problem?, description?, result?, selectedPhotoIds?, includeAttachment?, includeLink? }] (1~12) }
//   - items 에 담긴 활동만 배열 순서대로 쓴다. 연결 수상도 items 에 담긴 것만 나온다.
//   - 요청의 문구가 우선이고, 생략한 description 은 원본 설명을 쓴다(summary·problem·result 는 원본이 없어 생략).
//   - selectedPhotoIds: 원본 사진의 fileId. 지정한 사진만 넣는다(생략하면 사진 없음). JPEG·PNG 만 지원(WebP 는 건너뜀).
//   - includeAttachment / includeLink: true 로 보낸 경우에만 첨부 파일 이름 / 링크를 넣는다. 파일 주소는 넣지 않는다.
//   - purpose: 용도 표시용 문자열(30자, 예: "career"). PDF 내용에는 쓰지 않는다.
//   응답: application/pdf (portfolio.pdf 다운로드)
import { jsonError, UUID_PATTERN } from "@/lib/api/http";
import { activityColumns, FILE_BUCKET, fileIdOf, type ActivityRow } from "@/lib/api/activities";
import { readBody } from "@/lib/api/roadmaps";
import { renderActivityPortfolio, type PdfItem } from "@/lib/activity-pdf";
import { requireUser } from "@/lib/auth";
import { findMajor } from "@/lib/majors";

const MAX_ITEMS = 12;
const SCHOOL = "한성대학교";

type ItemInput = {
  activityId: string;
  summary: string | null;
  problem: string | null;
  description: string | null;
  result: string | null;
  selectedPhotoIds: string[];
  includeAttachment: boolean;
  includeLink: boolean;
};

const text = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
const bad = (message: string, details?: Record<string, unknown>) => jsonError(422, "invalid_input", message, details);

export async function POST(request: Request) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  const body = await readBody(request);
  if (!body) return bad("JSON 객체를 보내 주세요.");

  for (const [key, max] of [["title", 60], ["intro", 600], ["purpose", 30], ["targetJobId", 100]] as const) {
    if (body[key] !== undefined && body[key] !== null && (typeof body[key] !== "string" || (body[key] as string).length > max)) {
      return bad(`${key} 는 ${max}자 이하 문자열이어야 합니다.`, { field: key });
    }
  }
  if (!Array.isArray(body.items) || !body.items.length || body.items.length > MAX_ITEMS) {
    return bad(`items 에 포트폴리오에 넣을 활동을 1~${MAX_ITEMS}개 담아 주세요.`, { field: "items" });
  }
  const items: ItemInput[] = [];
  for (const [index, raw] of (body.items as unknown[]).entries()) {
    const o = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
    if (typeof o.activityId !== "string" || !UUID_PATTERN.test(o.activityId)) return bad("items[].activityId 를 확인해 주세요.", { index });
    for (const key of ["summary", "problem", "description", "result"]) {
      if (o[key] !== undefined && o[key] !== null && (typeof o[key] !== "string" || (o[key] as string).length > 1000)) {
        return bad(`items[].${key} 는 1000자 이하 문자열이어야 합니다.`, { index });
      }
    }
    for (const key of ["includeAttachment", "includeLink"]) {
      if (o[key] !== undefined && typeof o[key] !== "boolean") return bad(`items[].${key} 는 true 또는 false 여야 합니다.`, { index });
    }
    const photos = o.selectedPhotoIds ?? [];
    if (!Array.isArray(photos) || photos.length > 6 || !photos.every((p) => typeof p === "string")) {
      return bad("items[].selectedPhotoIds 는 사진 fileId 배열(최대 6개)이어야 합니다.", { index });
    }
    items.push({
      activityId: o.activityId,
      summary: text(o.summary, 1000), problem: text(o.problem, 1000), description: text(o.description, 1000), result: text(o.result, 1000),
      selectedPhotoIds: photos as string[], includeAttachment: o.includeAttachment === true, includeLink: o.includeLink === true,
    });
  }
  const ids = items.map((i) => i.activityId);
  if (new Set(ids).size !== ids.length) return bad("같은 활동을 두 번 넣을 수 없습니다.");

  const db = auth.supabase;
  const targetJobId = text(body.targetJobId, 100);
  const [activitiesRes, profileRes, jobRes] = await Promise.all([
    db.from("activities").select(activityColumns).eq("user_id", auth.userId).in("id", ids),
    db.from("profiles").select("name, major_id").eq("user_id", auth.userId).maybeSingle(),
    targetJobId ? db.from("jobs").select("name").eq("id", targetJobId).maybeSingle() : null,
  ]);
  if (activitiesRes.error || profileRes.error || jobRes?.error) {
    console.error("[portfolios/export] query failed:", activitiesRes.error?.code ?? profileRes.error?.code ?? jobRes?.error?.code);
    return jsonError(500, "internal", "활동 기록을 불러오지 못했습니다.");
  }
  if (targetJobId && !jobRes?.data) return bad("존재하지 않는 targetJobId 입니다.", { field: "targetJobId" });
  const rows = activitiesRes.data as ActivityRow[];
  if (rows.length !== ids.length) {
    const found = new Set(rows.map((r) => r.id));
    return jsonError(404, "not_found", "찾을 수 없는 활동이 있습니다.", { activityIds: ids.filter((i) => !found.has(i)) });
  }
  const byId = new Map(rows.map((r) => [r.id, r]));

  const pdfItems: PdfItem[] = [];
  for (const item of items) {
    const row = byId.get(item.activityId)!;
    const photos = new Map((row.photos ?? []).map((p) => [fileIdOf(p.path), p]));
    const missing = item.selectedPhotoIds.filter((id) => !photos.has(id));
    if (missing.length) return bad("이 활동에 없는 사진이 있습니다.", { activityId: row.id, fileIds: missing });
    const images: PdfItem["images"] = [];
    for (const fileId of item.selectedPhotoIds) {
      const photo = photos.get(fileId)!;
      if (!/\.(jpe?g|png)$/i.test(photo.path)) continue;
      const { data, error } = await db.storage.from(FILE_BUCKET).download(photo.path);
      if (error || !data) {
        console.error("[portfolios/export] photo download failed:", error?.message ?? "empty");
        continue;
      }
      images.push({ data: Buffer.from(await data.arrayBuffer()), caption: photo.caption || undefined });
    }
    const project = row.kind === "project";
    pdfItems.push({
      id: row.id,
      type: row.kind.toUpperCase() as PdfItem["type"],
      term: row.term,
      title: row.title,
      startDate: row.started_on, endDate: row.ended_on, role: row.role, teamSize: row.team_size,
      awardName: row.award_rank, awardDate: row.kind === "award" ? row.achieved_on : null,
      organizer: row.kind === "award" ? row.organization : null,
      issuer: row.kind === "certificate" ? row.organization : null,
      acquiredDate: row.kind === "certificate" ? row.achieved_on : null,
      projectId: row.kind === "award" ? row.related_project_id : null,
      summary: item.summary,
      problem: item.problem,
      description: item.description ?? (project ? row.description : null),
      result: item.result,
      link: item.includeLink ? row.link : null,
      attachmentName: item.includeAttachment && row.attachments?.[0] ? (row.attachments[0].name ?? fileIdOf(row.attachments[0].path)) : null,
      images,
    });
  }

  let pdf: Uint8Array<ArrayBuffer>;
  try {
    pdf = await renderActivityPortfolio({
      name: (profileRes.data?.name as string | undefined) ?? "",
      school: SCHOOL,
      department: findMajor((profileRes.data?.major_id as string | undefined) ?? "")?.departmentName ?? null,
      email: auth.email,
      title: text(body.title, 60) ?? "포트폴리오",
      targetJob: (jobRes?.data?.name as string | undefined) ?? null,
      intro: text(body.intro, 600),
      items: pdfItems,
    });
  } catch (e) {
    console.error("[portfolios/export] render failed:", e instanceof Error ? e.message : "unknown");
    return jsonError(500, "internal", "PDF를 만들지 못했습니다.");
  }
  return new Response(new Blob([pdf], { type: "application/pdf" }), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="portfolio.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
