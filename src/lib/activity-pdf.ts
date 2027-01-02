// 활동 기록으로 만드는 A4 포트폴리오 PDF(요청서 6.5, Figma 포폴 07).
//   첫 장: 이름·학교·학과·이메일·희망 직무·자기소개·프로젝트 요약·수상·자격증
//   프로젝트마다 상세: 기간·역할·팀 규모, 사진과 설명, 요약·문제·주요 기여·결과, 공개 자료, 연결 수상
// 요청에 담긴 활동만 그 순서대로 쓰고, 링크·첨부는 고른 경우에만 넣는다(호출하는 쪽에서 걸러서 넘김).
import path from "node:path";
import PDFDocument from "pdfkit";

export type PdfItem = {
  id: string;
  type: "PROJECT" | "AWARD" | "CERTIFICATE";
  term: string | null;
  title: string;
  startDate: string | null;
  endDate: string | null;
  role: string | null;
  teamSize: string | null;
  awardName: string | null;
  awardDate: string | null;
  organizer: string | null;
  issuer: string | null;
  acquiredDate: string | null;
  projectId: string | null;
  summary: string | null;
  problem: string | null;
  description: string | null;
  result: string | null;
  link: string | null; // 고르지 않았으면 null
  attachmentName: string | null; // 고르지 않았으면 null
  images: { data: Buffer; caption?: string }[]; // 고른 사진(JPEG·PNG)
};
export type PdfInput = {
  name: string;
  school: string;
  department: string | null;
  email: string | null;
  title: string;
  targetJob: string | null;
  intro: string | null;
  items: PdfItem[];
};

const FONT_DIR = path.join(process.cwd(), "node_modules/@expo-google-fonts/nanum-gothic");
const REGULAR = path.join(FONT_DIR, "400Regular/NanumGothic_400Regular.ttf");
const BOLD = path.join(FONT_DIR, "700Bold/NanumGothic_700Bold.ttf");
const NAVY = "#112b51";
const BLUE = "#1555cc";
const BODY = "#233957";
const MUTED = "#5b6b82";
const LINE = "#d5dded";
const MARGIN = 54;

const termLabel = (term: string | null) => (term ? `${term.slice(0, 4)}년 ${term.slice(5)}학기` : null);
const period = (a: PdfItem) =>
  a.startDate || a.endDate ? `${a.startDate ?? ""} ~ ${a.endDate ?? ""}`.trim() : termLabel(a.term);

export async function renderActivityPortfolio(input: PdfInput): Promise<Uint8Array<ArrayBuffer>> {
  const doc = new PDFDocument({ size: "A4", margin: MARGIN, font: REGULAR, info: { Title: input.title }, autoFirstPage: true });
  const chunks: Buffer[] = [];
  const finished = new Promise<Uint8Array<ArrayBuffer>>((resolve, reject) => {
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("error", reject);
    doc.on("end", () => resolve(new Uint8Array(Buffer.concat(chunks))));
  });
  const width = doc.page.width - MARGIN * 2;
  const bottom = () => doc.page.height - MARGIN;
  const rule = () => {
    doc.moveDown(0.6);
    doc.moveTo(MARGIN, doc.y).lineTo(MARGIN + width, doc.y).strokeColor(LINE).lineWidth(1).stroke();
    doc.moveDown(0.6);
  };
  const heading = (text: string) => doc.font(BOLD).fontSize(13).fillColor(BLUE).text(text, { lineGap: 3 });
  const body = (text: string) => doc.font(REGULAR).fontSize(10.5).fillColor(BODY).text(text, { lineGap: 4 });

  const projects = input.items.filter((a) => a.type === "PROJECT");
  const awards = input.items.filter((a) => a.type === "AWARD");
  const certificates = input.items.filter((a) => a.type === "CERTIFICATE");

  // 첫 장
  doc.font(BOLD).fontSize(10).fillColor(BLUE).text("포트폴리오");
  doc.moveDown(1.5).fontSize(26).fillColor(NAVY).text(input.title, { lineGap: 6 });
  doc.moveDown(0.8).font(BOLD).fontSize(14).fillColor(NAVY).text(input.name || " ");
  doc.font(REGULAR).fontSize(10.5).fillColor(MUTED)
    .text([input.school, input.department, input.email].filter(Boolean).join("  ·  "));
  if (input.targetJob) doc.moveDown(0.2).font(BOLD).fontSize(10.5).fillColor(BODY).text(`희망 직무  ${input.targetJob}`);
  if (input.intro) {
    rule();
    doc.font(REGULAR).fontSize(12).fillColor(BODY).text(input.intro, { lineGap: 6 });
  }
  const coverList = (label: string, items: PdfItem[], detail: (a: PdfItem) => string | null, extra?: (a: PdfItem) => void) => {
    if (!items.length) return;
    rule();
    heading(label);
    for (const a of items) {
      const d = detail(a);
      doc.moveDown(0.3).font(BOLD).fontSize(11).fillColor(NAVY).text(a.title, { continued: Boolean(d) });
      if (d) doc.font(REGULAR).fontSize(10).fillColor(MUTED).text(`   ${d}`);
      extra?.(a);
    }
  };
  coverList("프로젝트", projects, (a) => [period(a), a.role].filter(Boolean).join(" · ") || null, (a) => {
    if (a.summary) doc.font(REGULAR).fontSize(10).fillColor(BODY).text(a.summary, { lineGap: 2 });
  });
  coverList("수상", awards, (a) => [a.awardName, a.organizer, a.awardDate].filter(Boolean).join(" · ") || null);
  coverList("자격증", certificates, (a) => [a.issuer, a.acquiredDate].filter(Boolean).join(" · ") || null, (a) => {
    if (a.link) doc.font(REGULAR).fontSize(9.5).fillColor(BLUE).text(a.link, { link: a.link, underline: true });
  });

  // 프로젝트 상세
  for (const p of projects) {
    doc.addPage();
    doc.font(BOLD).fontSize(10).fillColor(BLUE).text("프로젝트");
    doc.moveDown(0.4).fontSize(20).fillColor(NAVY).text(p.title, { lineGap: 4 });
    const meta = [period(p), p.role ? `역할 ${p.role}` : null, p.teamSize ? `팀 ${p.teamSize}` : null].filter(Boolean);
    if (meta.length) doc.moveDown(0.2).font(REGULAR).fontSize(10.5).fillColor(MUTED).text(meta.join("  ·  "));
    if (p.summary) doc.moveDown(0.4).font(BOLD).fontSize(11.5).fillColor(BODY).text(p.summary, { lineGap: 3 });

    // 사진: 한 줄에 2장씩
    const gap = 12;
    const h = 160;
    for (let i = 0; i < p.images.length; i += 2) {
      const row = p.images.slice(i, i + 2);
      const hasCaption = row.some((img) => img.caption);
      if (doc.y + 12 + h + (hasCaption ? 22 : 8) > bottom()) doc.addPage();
      doc.moveDown(0.6);
      const w = (width - gap) / 2;
      const top = doc.y;
      row.forEach((img, j) => {
        const x = MARGIN + j * (w + gap);
        try {
          doc.image(img.data, x, top, { fit: [w, h], align: "center", valign: "center" });
        } catch {
          doc.rect(x, top, w, h).strokeColor(LINE).stroke();
        }
        if (img.caption) {
          doc.font(REGULAR).fontSize(9).fillColor(MUTED).text(img.caption, x, top + h + 4, { width: w, align: "center" });
        }
      });
      doc.x = MARGIN;
      doc.y = top + h + (hasCaption ? 22 : 8);
    }

    for (const [label, text] of [["문제 상황", p.problem], ["주요 기여", p.description], ["결과", p.result]] as const) {
      if (!text) continue;
      rule();
      heading(label);
      doc.moveDown(0.2);
      body(text);
    }

    const linked = awards.filter((a) => a.projectId === p.id);
    if (p.link || p.attachmentName) {
      rule();
      heading("공개 자료");
      if (p.link) {
        doc.moveDown(0.2).font(REGULAR).fontSize(10.5).fillColor(BLUE).text(`결과물 링크: ${p.link}`, { link: p.link, underline: true });
      }
      if (p.attachmentName) {
        doc.moveDown(0.2);
        body(`첨부: ${p.attachmentName}`);
      }
    }
    if (linked.length) {
      rule();
      heading("연결 수상");
      for (const a of linked) {
        doc.moveDown(0.2);
        body(`${a.title}${a.awardName ? ` (${a.awardName})` : ""}${a.awardDate ? `  ${a.awardDate}` : ""}`);
      }
    }
  }

  doc.end();
  return finished;
}
