// POST /api/logout  세션 쿠키를 지운다.
import {
  createSupabaseServerClient,
  isSupabaseConfigured,
} from "@/lib/supabase/server";
import { jsonError } from "@/lib/api/http";

export async function POST() {
  if (!isSupabaseConfigured()) {
    return jsonError(
      503,
      "upstream_unavailable",
      "로그아웃 연결이 아직 준비되지 않았습니다.",
    );
  }
  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.signOut();
    if (!error) return new Response(null, { status: 204 });
  } catch {
    // Report a failed sign-out instead of claiming the session was cleared.
  }
  return jsonError(
    503,
    "upstream_unavailable",
    "로그아웃하지 못했습니다. 잠시 후 다시 시도해 주세요.",
  );
}
