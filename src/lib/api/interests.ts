// 관심사 기록(career_interests). 트랙·직무 추천을 받을 때 입력한 관심사를 남겨
// GET /api/me/career-context 에서 다시 고를 수 있게 한다. 사용자 세션 클라이언트(RLS: 본인 것만)로 저장한다.
// 같은 관심사 문장은 한 번만 남긴다. 저장에 실패해도 추천 응답은 그대로 돌려준다(프로필이 없으면 저장되지 않음).
import type { SupabaseClient } from "@supabase/supabase-js";

export async function saveInterest(db: SupabaseClient, userId: string, text: string, trackId: string | null) {
  const value = text.trim().slice(0, 500);
  if (!value) return;
  const { data: existing, error: readError } = await db.from("career_interests").select("id")
    .eq("user_id", userId).eq("text", value).limit(1).maybeSingle();
  if (readError) {
    console.error("[interests] lookup failed:", readError.code);
    return;
  }
  if (existing) return;
  const { error } = await db.from("career_interests").insert({ user_id: userId, text: value, track_id: trackId });
  if (error) console.error("[interests] save failed:", error.code);
}
