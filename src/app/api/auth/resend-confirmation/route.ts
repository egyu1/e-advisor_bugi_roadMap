// POST /api/auth/resend-confirmation  { email }  가입 인증 메일 다시 보내기
//   가입 여부와 상관없이 같은 응답(202 { sent: true })을 돌려준다(가입된 이메일인지 알 수 없게).
//   같은 이메일은 60초에 한 번만 요청할 수 있다. 더 빨리 요청하거나 메일 발송 한도를 넘으면
//   429 too_many_requests(details.retryAfterSeconds, Retry-After 헤더).
//   인증 링크는 가입과 같이 /auth/confirm 으로 돌아온다. 로그인 없이 호출한다.
// 재요청 간격은 서버 인스턴스 메모리로 센다(서버리스 환경에서는 인스턴스마다 따로 셈). 메일 서버 한도는 Supabase 가 따로 지킨다.
import type { NextRequest } from "next/server";
import { jsonError } from "@/lib/api/http";
import { createSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase/server";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const INTERVAL_MS = 60_000;
const lastSent = new Map<string, number>();

function tooMany(seconds: number) {
  const res = jsonError(429, "too_many_requests", `잠시 후 다시 시도해 주세요(${seconds}초 뒤).`, { retryAfterSeconds: seconds });
  res.headers.set("Retry-After", String(seconds));
  return res;
}

export async function POST(request: NextRequest) {
  let body: { email?: unknown };
  try {
    body = await request.json();
  } catch {
    return jsonError(422, "invalid_input", "요청 본문이 올바른 JSON 이 아닙니다.");
  }
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!EMAIL_PATTERN.test(email) || email.length > 254) {
    return jsonError(422, "invalid_input", "올바른 이메일을 입력해 주세요.");
  }
  if (!isSupabaseConfigured()) {
    return jsonError(503, "upstream_unavailable", "인증 메일 발송 연결이 아직 준비되지 않았습니다.");
  }

  const now = Date.now();
  if (lastSent.size > 5000) {
    for (const [key, at] of lastSent) if (now - at >= INTERVAL_MS) lastSent.delete(key);
  }
  const previous = lastSent.get(email);
  if (previous && now - previous < INTERVAL_MS) return tooMany(Math.ceil((INTERVAL_MS - (now - previous)) / 1000));
  lastSent.set(email, now);

  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.resend({
      type: "signup",
      email,
      options: { emailRedirectTo: `${request.nextUrl.origin}/auth/confirm?next=/profile` },
    });
    if (error && (error.status === 429 || error.code === "over_email_send_rate_limit")) return tooMany(60);
    // 없는 이메일·이미 인증된 이메일 등은 같은 응답으로 숨긴다
    if (error) console.error("[resend-confirmation] failed:", error.code ?? error.status);
  } catch {
    return jsonError(503, "upstream_unavailable", "인증 메일 서비스에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.");
  }
  return Response.json({ sent: true }, { status: 202 });
}
