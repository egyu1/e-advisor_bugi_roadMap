import { jsonError } from "@/lib/api/http";

export const summaryFields = "id, title, jobId:job_id, description, visibility, updatedAt:updated_at";
export const roadmapFields = `${summaryFields}, terms`;

export function invalid(message: string) {
  return jsonError(422, "invalid_input", message);
}

export function missingRoadmap() {
  return jsonError(404, "not_found", "로드맵을 찾을 수 없습니다.");
}

export function roadmapError(error: { code: string }) {
  switch (error.code) {
    case "23503":
      return invalid("프로필 등록 여부와 목표 직무를 확인해 주세요.");
    case "22023":
      return invalid("시작 학기부터 종료 학기까지 1~40학기로 설정해 주세요.");
    case "23514":
      return invalid("학기와 학점 상한을 확인해 주세요. 담긴 학점보다 낮은 상한은 지정할 수 없습니다.");
    case "42501":
      return jsonError(403, "forbidden", "로드맵 접근 권한이 없습니다.");
    default:
      console.error("[roadmaps] query failed", error.code);
      return jsonError(500, "internal", "로드맵 처리에 실패했습니다.");
  }
}

export async function readBody(request: Request): Promise<Record<string, unknown> | null> {
  const value = await request.json().catch(() => null);
  return value && typeof value === "object" && !Array.isArray(value) ? value : null;
}

export function validLimit(value: unknown): value is number {
  return typeof value === "number" && value >= 0 && value <= 40;
}

export function nonEmpty(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}
