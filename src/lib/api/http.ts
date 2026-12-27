// API 공통 응답 형식. 오류는 { error: { code, message } } 로 통일한다.
// 상태 코드: 401 로그인 필요, 403 권한 없음, 404 없음, 422 입력 오류, 429 요청 과다, 503 외부 서비스 오류

export type ApiErrorCode =
  | "conflict"
  | "unauthorized"
  | "forbidden"
  | "not_found"
  | "invalid_input"
  | "too_many_requests"
  | "upstream_unavailable"
  | "internal";

export function jsonError(status: number, code: ApiErrorCode, message: string): Response {
  return Response.json({ error: { code, message } }, { status });
}

export const TERM_PATTERN = /^\d{4}-[12]$/;
export const COURSE_ID_PATTERN = /^[A-Za-z0-9]{1,20}$/;

// "컴퓨터프로그래밍 3주차: 4장 변수와 자료형" -> "4장 변수와 자료형"
// 적재 시 검색 품질을 위해 붙인 "과목명 N주차: " 접두어를 표시용으로 제거한다.
export function stripChunkPrefix(content: string, week: number | null): string {
  if (week === null) return content;
  const marker = `${week}주차: `;
  const idx = content.indexOf(marker);
  return idx >= 0 ? content.slice(idx + marker.length) : content;
}
