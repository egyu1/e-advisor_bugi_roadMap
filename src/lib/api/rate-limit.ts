// AI(Gemini) 호출 API 의 사용자별 호출 횟수 제한.
//
// 서버 인스턴스 메모리에 기록하는 간단한 방식이다. 서버리스 환경에서는 인스턴스마다 따로 세므로
// 정확한 전역 제한은 아니지만, 한 사용자가 짧은 시간에 반복 호출해 비용이 새는 것은 막는다.
// 정확한 제한이 필요해지면 DB 나 Redis 기반으로 바꾼다.
import { jsonError } from "@/lib/api/http";

type Window = { limit: number; ms: number; label: string };

// 한 사용자 기준, 모든 AI 기능 합산
const WINDOWS: Window[] = [
  { limit: 10, ms: 60_000, label: "1분" },
  { limit: 150, ms: 24 * 60 * 60_000, label: "하루" },
];

const hits = new Map<string, number[]>();
let lastSweep = Date.now();

function sweep(now: number) {
  const longest = Math.max(...WINDOWS.map((w) => w.ms));
  for (const [key, times] of hits) {
    const kept = times.filter((t) => now - t < longest);
    if (kept.length) hits.set(key, kept);
    else hits.delete(key);
  }
  lastSweep = now;
}

// 허용되면 호출을 기록하고 null, 넘으면 429 응답을 돌려준다.
export function limitAiCall(userId: string, now = Date.now()): Response | null {
  if (now - lastSweep > 10 * 60_000) sweep(now);
  const times = hits.get(userId) ?? [];
  for (const w of WINDOWS) {
    const inWindow = times.filter((t) => now - t < w.ms);
    if (inWindow.length >= w.limit) {
      const retryAfter = Math.max(1, Math.ceil((inWindow[0] + w.ms - now) / 1000));
      const response = jsonError(
        429,
        "too_many_requests",
        `AI 추천은 ${w.label}에 ${w.limit}번까지 쓸 수 있습니다. 잠시 후 다시 시도해 주세요.`,
        { retryAfterSeconds: retryAfter },
      );
      response.headers.set("Retry-After", String(retryAfter));
      return response;
    }
  }
  times.push(now);
  hits.set(userId, times);
  return null;
}
