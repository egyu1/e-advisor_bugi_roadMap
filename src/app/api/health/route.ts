import { connection } from "next/server";

async function isSupabaseReachable() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) return false;

  try {
    const response = await fetch(new URL("/auth/v1/health", url), {
      headers: { apikey: key },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(3000),
    });

    return response.ok;
  } catch {
    return false;
  }
}

export async function GET() {
  await connection();

  return Response.json({
    geminiKeySet: Boolean(process.env.GEMINI_API_KEY),
    supabaseReachable: await isSupabaseReachable(),
  });
}
