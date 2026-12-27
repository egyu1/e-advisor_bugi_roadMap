import { connection } from "next/server";
import {
  getSupabaseAdmin,
  isSupabaseAdminConfigured,
} from "@/lib/supabase/admin";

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

// 키 값은 절대 응답/로그에 포함하지 않는다. 설정 여부와 연결 성공 여부만 반환.
async function checkSupabase(): Promise<boolean> {
  if (!isSupabaseAdminConfigured()) return false;
  try {
    const { error } = await getSupabaseAdmin()
      .from("jobs")
      .select("*", { count: "exact", head: true })
      .abortSignal(AbortSignal.timeout(5000));
    if (error) {
      console.error("[health] supabase check failed:", error.code ?? "unknown");
      return false;
    }
    return true;
  } catch {
    console.error("[health] supabase check threw");
    return false;
  }
}

export async function GET() {
  // cacheComponents 환경에서 빌드 시 프리렌더되지 않고 요청 시점에 실행되도록 함
  await connection();
  const [supabaseReachable, supabaseOk] = await Promise.all([
    isSupabaseReachable(),
    checkSupabase(),
  ]);

  return Response.json({
    geminiKeySet: Boolean(process.env.GEMINI_API_KEY),
    supabaseReachable,
    supabaseConfigured: isSupabaseAdminConfigured(),
    supabaseOk,
  });
}
