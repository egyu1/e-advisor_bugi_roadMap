// GET /api/tracks?majorId=cse  트랙 코드표: { items: [{ id, name, summary, majorId }] }
// 지금 트랙은 컴퓨터공학부 4개(src/lib/tracks.ts). majorId 를 빼면 전부, 없는 전공이면 빈 목록.
// 회원 정보 입력 화면에서도 쓰므로 로그인 없이 열람할 수 있다(학교 공개 정보만 담는다).
import type { NextRequest } from "next/server";
import { TRACKS } from "@/lib/tracks";

const TRACK_MAJOR = "cse";

export function GET(request: NextRequest) {
  const majorId = request.nextUrl.searchParams.get("majorId");
  const items = majorId && majorId !== TRACK_MAJOR ? [] : TRACKS.map((t) => ({ ...t, majorId: TRACK_MAJOR }));
  return Response.json({ items });
}
