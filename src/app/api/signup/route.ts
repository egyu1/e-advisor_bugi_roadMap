// POST /api/signup  { email, password }
// 이메일 가입. 이메일 인증이 켜져 있으면 인증 메일이 발송되고, 링크는 /auth/confirm 으로 돌아온다.
import type { NextRequest } from "next/server";
import { jsonError } from "@/lib/api/http";
import {
  createSupabaseServerClient,
  isSupabaseConfigured,
} from "@/lib/supabase/server";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;

// 가입 허용 이메일 도메인. 비어 있으면 제한 없음. 예: ["hansung.ac.kr"]
const ALLOWED_EMAIL_DOMAINS: string[] = [];

export async function POST(request: NextRequest) {
  let body: { email?: unknown; password?: unknown };
  try {
    body = await request.json();
  } catch {
    return jsonError(
      422,
      "invalid_input",
      "요청 본문이 올바른 JSON 이 아닙니다.",
    );
  }
  const email =
    typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";

  if (!EMAIL_PATTERN.test(email) || email.length > 254) {
    return jsonError(422, "invalid_input", "올바른 이메일을 입력해 주세요.");
  }
  if (
    ALLOWED_EMAIL_DOMAINS.length > 0 &&
    !ALLOWED_EMAIL_DOMAINS.includes(email.split("@")[1])
  ) {
    return jsonError(
      422,
      "invalid_input",
      "학교 이메일로만 가입할 수 있습니다.",
    );
  }
  if (password.length < MIN_PASSWORD || password.length > 72) {
    return jsonError(
      422,
      "invalid_input",
      `비밀번호는 ${MIN_PASSWORD}~72자여야 합니다.`,
    );
  }

  if (!isSupabaseConfigured()) {
    return jsonError(
      503,
      "upstream_unavailable",
      "회원가입 연결이 아직 준비되지 않았습니다.",
    );
  }
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${request.nextUrl.origin}/auth/confirm?next=/profile`,
      },
    });

    if (error) {
      if (error.status === 429 || error.code === "over_email_send_rate_limit") {
        return jsonError(
          429,
          "too_many_requests",
          "요청이 많습니다. 잠시 후 다시 시도해 주세요.",
        );
      }
      if (
        error.code === "user_already_exists" ||
        error.code === "email_exists"
      ) {
        return jsonError(422, "invalid_input", "이미 가입된 이메일입니다.");
      }
      if (error.code === "weak_password") {
        return jsonError(
          422,
          "invalid_input",
          "더 안전한 비밀번호를 입력해 주세요.",
        );
      }
      console.error("[signup] failed:", error.code ?? error.status);
      return jsonError(500, "internal", "가입에 실패했습니다.");
    }

    return Response.json(
      {
        userId: data.user?.id ?? null,
        // true 면 메일함에서 인증 링크를 눌러야 로그인된다.
        needsEmailConfirmation: !data.session,
      },
      { status: 201 },
    );
  } catch {
    return jsonError(
      503,
      "upstream_unavailable",
      "회원가입 서비스에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.",
    );
  }
}
