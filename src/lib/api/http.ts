// API 공통 응답 형식. 오류는 { error: { code, message } } 로 통일한다.
// 상태 코드: 401 로그인 필요, 403 권한 없음, 404 없음, 422 입력 오류, 429 요청 과다, 503 외부 서비스 오류

export type ApiErrorCode =
  | "conflict"
  | "unauthorized"
  | "forbidden"
  | "not_found"
  | "invalid_input"
  | "credit_limit_exceeded"
  | "course_not_offered"
  | "posting_unreadable"
  | "too_many_requests"
  | "upstream_unavailable"
  | "internal";

// details: 화면 표시에 필요한 추가 정보(예: 학점 상한 초과 시 현재·요청 후 학점과 상한)
export function jsonError(
  status: number,
  code: ApiErrorCode,
  message: string,
  details?: Record<string, unknown>,
): Response {
  return Response.json({ error: details ? { code, message, details } : { code, message } }, { status });
}

export const TERM_PATTERN = /^\d{4}-[12]$/;
export const COURSE_ID_PATTERN = /^[A-Za-z0-9]{1,20}$/;
export const UUID_PATTERN = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i;

// "컴퓨터프로그래밍 3주차: 4장 변수와 자료형" -> "4장 변수와 자료형"
// 적재 시 검색 품질을 위해 붙인 "과목명 N주차: " 접두어를 표시용으로 제거한다.
// 주차 청크에서 그 주 수업 주제(첫 항목, 100자). 주차 정보가 없거나 비어 있으면 null.
export function weekTopic(content: string, week: number | null): string | null {
  if (week === null) return null;
  const first = stripChunkPrefix(content, week).split(" / ")[0].replace(/\s+/g, " ").replace(/^[-–•·*\s]+/, "").trim();
  if (!first) return null;
  return first.length > 100 ? `${first.slice(0, 99)}…` : first;
}

export function stripChunkPrefix(content: string, week: number | null): string {
  if (week === null) return content;
  const marker = `${week}주차: `;
  const idx = content.indexOf(marker);
  return idx >= 0 ? content.slice(idx + marker.length) : content;
}
