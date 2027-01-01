// GET /auth/confirm  이메일 인증 링크가 돌아오는 주소.
// - ?token_hash=...&type=signup  (이메일 템플릿을 token_hash 방식으로 바꾼 경우, 다른 기기에서 열어도 동작)
// - ?code=...                    (기본 PKCE 방식, 가입한 같은 브라우저에서 열어야 동작)
// 성공하면 next(기본 /profile)로, 실패하면 /login?error=confirm 으로 이동한다.
import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import {
  createSupabaseServerClient,
  isSupabaseConfigured,
} from "@/lib/supabase/server";

function safeNext(raw: string | null): string {
  // 외부 주소로의 이동(open redirect) 방지: 같은 사이트 경로만 허용
  return raw &&
    raw.startsWith("/") &&
    !raw.startsWith("//") &&
    !raw.startsWith("/\\")
    ? raw
    : "/profile";
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const next = safeNext(params.get("next"));
  const tokenHash = params.get("token_hash");
  const type = params.get("type") as EmailOtpType | null;
  const code = params.get("code");

  let ok = false;
  if (isSupabaseConfigured() && ((tokenHash && type) || code)) {
    try {
      const supabase = await createSupabaseServerClient();
      if (tokenHash && type) {
        const { error } = await supabase.auth.verifyOtp({
          token_hash: tokenHash,
          type,
        });
        ok = !error;
      } else if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        ok = !error;
      }
    } catch {
      ok = false;
    }
  }

  const target = new URL(
    ok ? next : "/login?error=confirm",
    request.nextUrl.origin,
  );
  return NextResponse.redirect(target);
}
