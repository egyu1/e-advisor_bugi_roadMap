// 로드맵 항목(todos) 공통 로직. 사용자 세션 클라이언트로 실행해 RLS(본인 데이터만)를 따른다.
//
// 정책(팀장 결정, 2026-12-28)
// - 상태값: planned / in_progress / done (DB 그대로)
// - 직접 입력(custom) 항목은 학점 계산에서 제외(학점 컬럼 없음)
// - 학기 학점 상한 초과는 막는다(DB 트리거가 최종 보장, API 는 사전 검사로 화면에 보여 줄 숫자를 돌려줌)
// - 같은 학기(1/2학기) 자료가 있으면 개설되는 것으로 본다(course.offering: listed/expected/none)
//
// 응답 항목 형식은 GET /api/roadmaps/{id} 의 todos 와 같고, course.offering 만 추가된다.
import type { SupabaseClient } from "@supabase/supabase-js";
import { categoryFields, type Student } from "@/lib/categories";
import { offeringStatus, type Offering } from "@/lib/terms";

export const TODO_STATUSES = ["planned", "in_progress", "done"] as const;
export type TodoStatus = (typeof TODO_STATUSES)[number];
export const TODO_TYPES = ["course", "extracurricular", "custom"] as const;
export type TodoType = (typeof TODO_TYPES)[number];

export const todoFields = `id, roadmapId:roadmap_id, term, type, courseId:course_id, activityId:activity_id, section,
  title, memo, position, status, course:courses(name, credits, offerings, track_rules), activity:extracurriculars(title)`;

type TodoRow = {
  term: string;
  course: { name: string; credits: number | string; offerings: Offering[]; track_rules?: unknown } | null;
  [key: string]: unknown;
};

// student 를 넘기면 학번·트랙별 이수구분까지 반영한다(없으면 강의계획서 기본 이수구분).
export function toTodo(row: unknown, student?: Student) {
  const t = row as TodoRow;
  const { course, ...rest } = t;
  return {
    ...rest,
    course: course
      ? {
          name: course.name,
          credits: Number(course.credits),
          offering: offeringStatus(course.offerings, t.term),
          ...categoryFields(course.track_rules, student),
        }
      : null,
  };
}

export type CreditExceeded = {
  term: string;
  creditLimit: number;
  currentCredits: number;
  addingCredits: number;
  afterCredits: number;
};
export type CreditCheck =
  | { kind: "ok" }
  | { kind: "error"; code: string }
  | { kind: "notFound" }
  | { kind: "termMissing" }
  | { kind: "exceeded"; exceeded: CreditExceeded };

// 학기에 과목을 담거나 옮기기 전: 학기 존재 여부와 학점 상한 검사.
export async function checkCreditLimit(
  db: SupabaseClient,
  roadmapId: string,
  term: string,
  addingCredits: number,
  excludeTodoId?: string,
): Promise<CreditCheck> {
  const { data: map, error: mapError } = await db.from("roadmaps").select("terms").eq("id", roadmapId).maybeSingle();
  if (mapError) return { kind: "error", code: mapError.code };
  if (!map) return { kind: "notFound" };
  const setting = (map.terms as Record<string, { creditLimit: number }>)[term];
  if (!setting) return { kind: "termMissing" };

  let q = db.from("todos").select("id, courses(credits)").eq("roadmap_id", roadmapId).eq("term", term).eq("type", "course");
  if (excludeTodoId) q = q.neq("id", excludeTodoId);
  const { data: rows, error } = await q;
  if (error) return { kind: "error", code: error.code };

  const current = (rows as unknown as { courses: { credits: number | string } | null }[]).reduce(
    (s, r) => s + Number(r.courses?.credits ?? 0),
    0,
  );
  if (current + addingCredits > setting.creditLimit) {
    return {
      kind: "exceeded",
      exceeded: { term, creditLimit: setting.creditLimit, currentCredits: current, addingCredits, afterCredits: current + addingCredits },
    };
  }
  return { kind: "ok" };
}

export function creditExceededMessage(e: CreditExceeded) {
  return `${e.term} 학기 학점 상한(${e.creditLimit}학점)을 넘습니다. 현재 ${e.currentCredits}학점, 담으면 ${e.afterCredits}학점.`;
}
