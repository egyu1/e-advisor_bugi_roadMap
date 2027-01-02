import PDFDocument from "pdfkit";
import path from "node:path";
import type { PortfolioItem } from "@/lib/api/portfolios";

type Portfolio = {
  title: string;
  purpose: string;
  intro: string | null;
  items: PortfolioItem[];
};

export async function renderPortfolio(portfolio: Portfolio) {
  const regular = path.join(process.cwd(), "node_modules/@expo-google-fonts/nanum-gothic/400Regular/NanumGothic_400Regular.ttf");
  const bold = path.join(process.cwd(), "node_modules/@expo-google-fonts/nanum-gothic/700Bold/NanumGothic_700Bold.ttf");
  const doc = new PDFDocument({ size: "A4", margin: 54, font: regular, info: { Title: portfolio.title } });
  const chunks: Buffer[] = [];
  const finished = new Promise<Uint8Array<ArrayBuffer>>((resolve, reject) => {
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("error", reject);
    doc.on("end", () => resolve(new Uint8Array(Buffer.concat(chunks))));
  });
  doc.font(bold).fontSize(11).fillColor("#1555cc")
    .text(portfolio.purpose === "career" ? "부기로드맵  /  취업용" : "부기로드맵  /  상담용");
  doc.moveDown().fontSize(24).fillColor("#112b51").text(portfolio.title, { lineGap: 5 });
  if (portfolio.intro) {
    doc.moveDown(0.6).font(regular).fontSize(12).fillColor("#334761").text(portfolio.intro, { lineGap: 5 });
  }
  for (const item of portfolio.items) {
    if (!item?.title || item.selected === false) continue;
    if (doc.y > doc.page.height - 155) doc.addPage();
    doc.moveDown(1.2).font(bold).fontSize(15).fillColor("#123d85").text(item.title, { lineGap: 3 });
    doc.font(regular).fontSize(11).fillColor("#233957");
    if (item.description) doc.moveDown(0.5).text(item.description, { lineGap: 4 });
    if (item.link && /^https?:\/\//i.test(item.link)) {
      doc.moveDown(0.4).fillColor("#1555cc").text(item.link, { link: item.link, underline: true });
    }
  }
  doc.end();
  return finished;
}
