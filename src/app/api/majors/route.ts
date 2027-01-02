// GET /api/majors  전공 코드표: { items: [{ id, name }] }
// 회원 정보 입력 화면에서도 쓰므로 로그인 없이 열람할 수 있다(학교 공개 정보만 담는다).
import { MAJORS } from "@/lib/majors";

export function GET() {
  return Response.json({ items: MAJORS });
}
