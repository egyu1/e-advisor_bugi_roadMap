import { requireUser } from "@/lib/auth";
import { portfolioError, portfolioFields, savePortfolio } from "@/lib/api/portfolios";

export async function GET() {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  const { data, error } = await auth.supabase.from("portfolios").select(portfolioFields)
    .eq("user_id", auth.userId).order("title").order("id");
  if (error) return portfolioError(error);
  return Response.json({ items: data });
}

export async function POST(request: Request) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  return savePortfolio(auth, request, "create");
}

export async function PATCH(request: Request) {
  const auth = await requireUser();
  if (auth instanceof Response) return auth;
  return savePortfolio(auth, request, "update");
}
