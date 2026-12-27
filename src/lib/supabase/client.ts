"use client";
// 브라우저(클라이언트 컴포넌트)용 Supabase 클라이언트. 공개 키(NEXT_PUBLIC_*)만 사용한다.
// 로그인·가입은 /api/login, /api/signup 을 쓰는 것을 기본으로 하고,
// 이 클라이언트는 실시간 기능 등 브라우저에서 직접 필요할 때만 쓴다.
import { createBrowserClient } from "@supabase/ssr";

export function createSupabaseBrowserClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}
