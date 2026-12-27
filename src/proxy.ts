// 요청마다 Supabase 세션(액세스 토큰)을 갱신해 쿠키에 다시 쓴다.
// 페이지 접근 제한(로그인 안 하면 이동 등)은 여기서 하지 않는다.
// 권한 확인은 각 API 에서 requireUser() 로 반드시 다시 한다.
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return response;

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  // 세션을 읽으면서 만료된 토큰이면 갱신한다(setAll 로 응답 쿠키에 기록).
  await supabase.auth.getClaims();
  return response;
}

export const config = {
  matcher: [
    // 정적 파일, 이미지, 파비콘, health 체크는 제외
    "/((?!_next/static|_next/image|favicon.ico|api/health|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
