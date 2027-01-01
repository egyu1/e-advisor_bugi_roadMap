// POST /api/login  { email, password }
// 성공하면 세션 쿠키가 설정된다. 이후 같은 브라우저의 API 요청은 로그인 상태가 된다.
import { jsonError } from "@/lib/api/http";
import {
  createSupabaseServerClient,
  isSupabaseConfigured,
} from "@/lib/supabase/server";

export async function POST(request: Request) {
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
  if (!email || !password) {
    return jsonError(
      422,
      "invalid_input",
      "이메일과 비밀번호를 입력해 주세요.",
    );
  }

  if (!isSupabaseConfigured()) {
    return jsonError(
      503,
      "upstream_unavailable",
      "로그인 연결이 아직 준비되지 않았습니다.",
    );
  }
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      if (error.code === "email_not_confirmed") {
        return jsonError(403, "forbidden", "이메일 인증을 먼저 완료해 주세요.");
      }
      if (error.status === 429) {
        return jsonError(
          429,
          "too_many_requests",
          "요청이 많습니다. 잠시 후 다시 시도해 주세요.",
        );
      }
      if (error.code === "invalid_credentials" || error.status === 400) {
        return jsonError(
          401,
          "unauthorized",
          "이메일 또는 비밀번호가 올바르지 않습니다.",
        );
      }
      console.error("[login] failed:", error.code ?? error.status);
      return jsonError(500, "internal", "로그인에 실패했습니다.");
    }

    return Response.json({
      userId: data.user.id,
      email: data.user.email ?? null,
    });
  } catch {
    return jsonError(
      503,
      "upstream_unavailable",
      "로그인 서비스에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.",
    );
  }
}
