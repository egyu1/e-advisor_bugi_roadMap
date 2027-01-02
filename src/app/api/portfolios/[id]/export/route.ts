import { requireUser } from "@/lib/auth";
import { getPortfolio } from "@/lib/api/portfolios";
import { invalid } from "@/lib/api/roadmaps";
import { renderPortfolio } from "@/lib/portfolio-pdf";

export async function GET(request: Request, context: RouteContext<"/api/portfolios/[id]/export">) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  const format = new URL(request.url).searchParams.get("format") ?? "pdf";
  if (format !== "pdf") return invalid("PDF 형식만 지원합니다.");
  const { id } = await context.params;
  const portfolio = await getPortfolio(auth, id);
  if (portfolio instanceof Response) return portfolio;
  const pdf = await renderPortfolio(portfolio);
  return new Response(new Blob([pdf], { type: "application/pdf" }), {
    headers: {
      "Content-Disposition": `attachment; filename="portfolio-${id}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
