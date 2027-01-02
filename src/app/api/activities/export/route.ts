// POST /api/activities/export  고른 활동으로 A4 포트폴리오 PDF 만들기(Figma 포폴 07)
//   { activityIds: [uuid, ...](1~12, 표시 순서), title?, intro?, targetJob?, drafts?: { [activityId]: { problem, action, result } } }
//   - drafts: AI 초안(POST /api/activities/recommend)을 학생이 고친 문장. 없으면 활동 설명을 그대로 쓴다.
//   응답: application/pdf (첨부 파일)
// 사진은 프로젝트마다 앞의 2장(JPEG·PNG)만 넣는다. WebP 는 PDF 라이브러리가 지원하지 않아 건너뛴다.
import { jsonError, UUID_PATTERN } from "@/lib/api/http";
import { activityFields, FILE_BUCKET, type FileRef } from "@/lib/api/activities";
import { invalid, readBody } from "@/lib/api/roadmaps";
import { renderActivityPortfolio, type PdfActivity, type PdfDraft } from "@/lib/activity-pdf";
import { requireUser } from "@/lib/auth";

const MAX_ITEMS = 12;
const MAX_TEXT = 600;
const SCHOOL = "한성대학교 컴퓨터공학부";

type Row = Omit<PdfActivity, "images" | "attachments"> & { photos: FileRef[]; attachments: FileRef[] };

const text = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);

export async function POST(request: Request) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  const body = await readBody(request);
  if (!body) return invalid("JSON 객체를 보내 주세요.");

  const ids = body.activityIds;
  if (!Array.isArray(ids) || !ids.length || ids.length > MAX_ITEMS ||
      !ids.every((id) => typeof id === "string" && UUID_PATTERN.test(id)) || new Set(ids).size !== ids.length) {
    return invalid(`포트폴리오에 넣을 활동을 1~${MAX_ITEMS}개 골라 주세요.`);
  }
  for (const [key, max] of [["title", 60], ["intro", 400], ["targetJob", 60]] as const) {
    if (body[key] !== undefined && body[key] !== null && (typeof body[key] !== "string" || (body[key] as string).length > max)) {
      return invalid(`${key} 는 ${max}자 이하 문자열이어야 합니다.`);
    }
  }
  const drafts: Record<string, PdfDraft> = {};
  if (body.drafts !== undefined) {
    if (typeof body.drafts !== "object" || body.drafts === null || Array.isArray(body.drafts)) return invalid("drafts 형식을 확인해 주세요.");
    for (const [id, d] of Object.entries(body.drafts as Record<string, unknown>)) {
      if (!ids.includes(id) || typeof d !== "object" || d === null) return invalid("drafts 는 고른 활동의 초안만 넣어 주세요.");
      const draft = d as Record<string, unknown>;
      drafts[id] = {
        problem: text(draft.problem, MAX_TEXT) ?? "",
        action: text(draft.action, MAX_TEXT) ?? "",
        result: text(draft.result, MAX_TEXT) ?? "",
      };
    }
  }

  const db = auth.supabase;
  const [activitiesRes, profileRes] = await Promise.all([
    db.from("activities").select(activityFields).in("id", ids),
    db.from("profiles").select("name").maybeSingle(),
  ]);
  if (activitiesRes.error || profileRes.error) {
    console.error("[activities/export] query failed:", activitiesRes.error?.code ?? profileRes.error?.code);
    return jsonError(500, "internal", "활동 기록을 불러오지 못했습니다.");
  }
  const rows = activitiesRes.data as unknown as Row[];
  if (rows.length !== ids.length) return jsonError(404, "not_found", "찾을 수 없는 활동이 있습니다.");
  const byId = new Map(rows.map((r) => [r.id, r]));

  // 프로젝트 사진 앞 2장(JPEG·PNG)을 내려받는다(본인 폴더만 RLS 로 허용)
  const activities: PdfActivity[] = [];
  for (const id of ids as string[]) {
    const row = byId.get(id)!;
    const images: PdfActivity["images"] = [];
    if (row.kind === "project") {
      for (const photo of (row.photos ?? []).filter((p) => /\.(jpe?g|png)$/i.test(p.path)).slice(0, 2)) {
        const { data, error } = await db.storage.from(FILE_BUCKET).download(photo.path);
        if (error || !data) {
          console.error("[activities/export] photo download failed:", error?.message ?? "empty");
          continue;
        }
        images.push({ data: Buffer.from(await data.arrayBuffer()), caption: photo.caption || undefined });
      }
    }
    const { photos, ...rest } = row;
    activities.push({ ...rest, attachments: row.attachments ?? [], images: photos?.length ? images : [] });
  }

  let pdf: Uint8Array<ArrayBuffer>;
  try {
    pdf = await renderActivityPortfolio({
      name: (profileRes.data?.name as string | undefined) ?? "",
      school: SCHOOL,
      email: auth.email,
      title: text(body.title, 60) ?? "포트폴리오",
      targetJob: text(body.targetJob, 60),
      intro: text(body.intro, 400),
      activities,
      drafts,
    });
  } catch (e) {
    console.error("[activities/export] render failed:", e instanceof Error ? e.message : "unknown");
    return jsonError(500, "internal", "PDF를 만들지 못했습니다.");
  }
  return new Response(new Blob([pdf], { type: "application/pdf" }), {
    headers: {
      "Content-Disposition": `attachment; filename="portfolio.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
