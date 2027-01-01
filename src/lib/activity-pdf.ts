// 활동 기록으로 만드는 A4 포트폴리오 PDF(Figma 포폴 07).
//   1쪽 표지: 이름, 학교·학부, 이메일, 소개, 대표 프로젝트, 수상, 자격증
//   프로젝트마다 1쪽: 기간·역할·팀 규모, 결과물 사진 2장, 문제 / 내가 바꾼 점 / 확인한 결과, 관련 자료, 연결된 수상
import path from "node:path";
import PDFDocument from "pdfkit";

export type PdfDraft = { problem: string; action: string; result: string };
export type PdfActivity = {
  id: string;
  kind: "project" | "award" | "certificate";
  term: string | null;
  title: string;
  startedOn: string | null;
  endedOn: string | null;
  role: string | null;
  teamSize: string | null;
  achievedOn: string | null;
  organization: string | null;
  awardRank: string | null;
  relatedProjectId: string | null;
  description: string | null;
  link: string | null;
  attachments: { name?: string }[];
  // 표에 넣을 사진(JPEG·PNG 바이트, 최대 2장)과 설명
  images: { data: Buffer; caption?: string }[];
};
export type PdfInput = {
  name: string;
  school: string;
  email: string | null;
  title: string;
  targetJob: string | null;
  intro: string | null;
  activities: PdfActivity[]; // 사용자가 고른 순서
  drafts: Record<string, PdfDraft>;
};

const FONT_DIR = path.join(process.cwd(), "node_modules/@expo-google-fonts/nanum-gothic");
const REGULAR = path.join(FONT_DIR, "400Regular/NanumGothic_400Regular.ttf");
const BOLD = path.join(FONT_DIR, "700Bold/NanumGothic_700Bold.ttf");
const NAVY = "#112b51";
const BLUE = "#1555cc";
const BODY = "#233957";
const MUTED = "#5b6b82";
const LINE = "#d5dded";

const termLabel = (term: string | null) => (term ? `${term.slice(0, 4)}년 ${term.slice(5)}학기` : null);
const period = (a: PdfActivity) =>
  a.startedOn || a.endedOn ? `${a.startedOn ?? ""} ~ ${a.endedOn ?? ""}`.trim() : termLabel(a.term);

export async function renderActivityPortfolio(input: PdfInput): Promise<Uint8Array<ArrayBuffer>> {
  const doc = new PDFDocument({ size: "A4", margin: 54, font: REGULAR, info: { Title: input.title }, autoFirstPage: true });
  const chunks: Buffer[] = [];
  const finished = new Promise<Uint8Array<ArrayBuffer>>((resolve, reject) => {
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("error", reject);
    doc.on("end", () => resolve(new Uint8Array(Buffer.concat(chunks))));
  });
  const width = doc.page.width - 108;
  const rule = () => {
    doc.moveDown(0.6);
    doc.moveTo(54, doc.y).lineTo(54 + width, doc.y).strokeColor(LINE).lineWidth(1).stroke();
    doc.moveDown(0.6);
  };
  const heading = (text: string) => doc.font(BOLD).fontSize(13).fillColor(BLUE).text(text, { lineGap: 3 });
  const body = (text: string) => doc.font(REGULAR).fontSize(10.5).fillColor(BODY).text(text, { lineGap: 4 });

  const projects = input.activities.filter((a) => a.kind === "project");
  const awards = input.activities.filter((a) => a.kind === "award");
  const certificates = input.activities.filter((a) => a.kind === "certificate");

  // 표지
  doc.font(BOLD).fontSize(10).fillColor(BLUE).text(`부기로드맵 포트폴리오${input.targetJob ? `  /  ${input.targetJob}` : ""}`);
  doc.moveDown(1.5).fontSize(26).fillColor(NAVY).text(input.title, { lineGap: 6 });
  doc.moveDown(0.8).font(BOLD).fontSize(14).fillColor(NAVY).text(input.name);
  doc.font(REGULAR).fontSize(10.5).fillColor(MUTED).text([input.school, input.email].filter(Boolean).join("  ·  "));
  if (input.intro) {
    rule();
    doc.font(REGULAR).fontSize(12).fillColor(BODY).text(input.intro, { lineGap: 6 });
  }
  const coverList = (label: string, items: PdfActivity[], detail: (a: PdfActivity) => string | null) => {
    if (!items.length) return;
    rule();
    heading(label);
    for (const a of items) {
      doc.moveDown(0.3).font(BOLD).fontSize(11).fillColor(NAVY).text(a.title, { continued: Boolean(detail(a)) });
      const d = detail(a);
      if (d) doc.font(REGULAR).fontSize(10).fillColor(MUTED).text(`   ${d}`);
    }
  };
  coverList("대표 프로젝트", projects, (a) => [period(a), a.role].filter(Boolean).join(" · ") || null);
  coverList("수상", awards, (a) => [a.awardRank, a.organization, a.achievedOn].filter(Boolean).join(" · ") || null);
  coverList("자격증", certificates, (a) => [a.organization, a.achievedOn].filter(Boolean).join(" · ") || null);

  // 프로젝트별 페이지
  for (const p of projects) {
    doc.addPage();
    doc.font(BOLD).fontSize(10).fillColor(BLUE).text("프로젝트");
    doc.moveDown(0.4).fontSize(20).fillColor(NAVY).text(p.title, { lineGap: 4 });
    const meta = [period(p), p.role ? `역할 ${p.role}` : null, p.teamSize ? `팀 ${p.teamSize}` : null].filter(Boolean);
    if (meta.length) doc.moveDown(0.2).font(REGULAR).fontSize(10.5).fillColor(MUTED).text(meta.join("  ·  "));

    if (p.images.length) {
      doc.moveDown(0.8);
      const gap = 12;
      const count = Math.min(2, p.images.length);
      const w = (width - gap * (count - 1)) / count;
      const h = 170;
      const top = doc.y;
      p.images.slice(0, 2).forEach((img, i) => {
        const x = 54 + i * (w + gap);
        try {
          doc.image(img.data, x, top, { fit: [w, h], align: "center", valign: "center" });
        } catch {
          doc.rect(x, top, w, h).strokeColor(LINE).stroke();
        }
        if (img.caption) {
          doc.font(REGULAR).fontSize(9).fillColor(MUTED).text(img.caption, x, top + h + 4, { width: w, align: "center" });
        }
      });
      doc.x = 54;
      doc.y = top + h + (p.images.some((i) => i.caption) ? 22 : 8);
    }

    const draft = input.drafts[p.id];
    const sections: [string, string | null | undefined][] = draft
      ? [["문제", draft.problem], ["내가 바꾼 점", draft.action], ["확인한 결과", draft.result]]
      : [["주요 기여", p.description]];
    for (const [label, text] of sections) {
      if (!text) continue;
      rule();
      heading(label);
      doc.moveDown(0.2);
      body(text);
    }

    const related = [
      p.link ? `결과물 링크: ${p.link}` : null,
      ...p.attachments.map((f) => (f.name ? `첨부: ${f.name}` : null)),
      ...awards.filter((a) => a.relatedProjectId === p.id).map((a) => `수상: ${a.title}${a.awardRank ? ` (${a.awardRank})` : ""}`),
    ].filter((x): x is string => Boolean(x));
    if (related.length) {
      rule();
      heading("관련 자료");
      for (const r of related) {
        doc.moveDown(0.2);
        if (r.startsWith("결과물 링크: ") && p.link) {
          doc.font(REGULAR).fontSize(10.5).fillColor(BLUE).text(r, { link: p.link, underline: true });
        } else body(r);
      }
    }
  }

  doc.end();
  return finished;
}
