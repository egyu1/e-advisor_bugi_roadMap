// API 에서 로그인 사용자를 확인하는 헬퍼.
// 사용 예:
//   const auth = await requireUser();
//   if (auth instanceof Response) return auth;   // 401
//   const { supabase, userId } = auth;           // RLS 가 적용된 클라이언트
import type { SupabaseClient } from "@supabase/supabase-js";
import { jsonError } from "@/lib/api/http";
import {
  createSupabaseServerClient,
  isSupabaseConfigured,
} from "@/lib/supabase/server";

export type AuthContext = {
  supabase: SupabaseClient;
  userId: string;
  email: string | null;
};

export async function requireUser(): Promise<AuthContext | Response> {
  if (!isSupabaseConfigured()) {
    return jsonError(
      503,
      "upstream_unavailable",
      "인증 서비스 연결이 아직 준비되지 않았습니다.",
    );
  }
  try {
    const supabase = await createSupabaseServerClient();
    // getClaims 는 JWT 서명을 검증한다(쿠키 값을 그대로 믿지 않음).
    const { data, error } = await supabase.auth.getClaims();
    const userId = data?.claims?.sub;
    if (error || !userId) {
      return jsonError(401, "unauthorized", "로그인이 필요합니다.");
    }
    const email =
      typeof data.claims.email === "string" ? data.claims.email : null;
    return { supabase, userId, email };
  } catch {
    return jsonError(
      503,
      "upstream_unavailable",
      "인증 서비스에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.",
    );
  }
}
