import { requireUser } from "@/lib/auth";
import { UUID_PATTERN } from "@/lib/api/http";
import { invalid } from "@/lib/api/roadmaps";
import { getPortfolio, missingPortfolio, portfolioError, savePortfolio } from "@/lib/api/portfolios";

type Context = RouteContext<"/api/portfolios/[id]">;

export async function GET(_request: Request, context: Context) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  const portfolio = await getPortfolio(auth, (await context.params).id);
  return portfolio instanceof Response ? portfolio : Response.json(portfolio);
}

export async function PATCH(request: Request, context: Context) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  return savePortfolio(auth, request, "update", (await context.params).id);
}

export async function DELETE(_request: Request, context: Context) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  const { id } = await context.params;
  if (!UUID_PATTERN.test(id)) return invalid("포트폴리오 ID를 확인해 주세요.");
  const { data, error } = await auth.supabase.from("portfolios").delete()
    .eq("id", id).eq("user_id", auth.userId).select("id").maybeSingle();
  if (error) return portfolioError(error);
  return data ? new Response(null, { status: 204 }) : missingPortfolio();
}
