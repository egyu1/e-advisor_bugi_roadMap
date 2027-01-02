// 로드맵 항목(todos) 공통 로직. 사용자 세션 클라이언트로 실행해 RLS(본인 데이터만)를 따른다.
//
// 정책(팀장 결정, 2026-12-28)
// - 상태값: planned / in_progress / done (DB 그대로)
// - 직접 입력(custom) 항목은 학점 계산에서 제외(학점 컬럼 없음)
// - 학기 학점 상한 초과는 막는다(DB 트리거가 최종 보장, API 는 사전 검사로 화면에 보여 줄 숫자를 돌려줌)
// - 같은 학기(1/2학기) 자료가 있으면 개설되는 것으로 본다(course.offering: listed/expected/none)
//
// 응답 항목 형식은 GET /api/roadmaps/{id} 의 todos 와 같다.
//   course: { name, credits, offering, creditCategory, creditCategoryName, creditTrack }
//   이수 완료(done) 과목은 실제 인정 기록(course_history)의 이수구분, 그 밖에는 내 학번·트랙 규칙.
import type { SupabaseClient } from "@supabase/supabase-js";
import { categoryFields, recordedCategoryFields, type Student } from "@/lib/categories";
import { offeringStatus, type Offering } from "@/lib/terms";

export type StudentContext = { student: Student; records: Map<string, { category: unknown; trackId: unknown }> };

// 과목 이수구분을 학번·트랙에 맞춰 보여 주고, 이수 완료 과목은 실제 인정 기록을 쓰기 위해.
// 조회에 실패해도 응답은 돌려준다(기본 이수구분으로 표시).
export async function loadStudent(db: SupabaseClient, userId: string): Promise<StudentContext> {
  const [{ data: profile }, { data: history }] = await Promise.all([
    db.from("profiles").select("admission_year, track_ids").eq("user_id", userId).maybeSingle(),
    db.from("course_history").select("course_id, category, track_id").eq("user_id", userId),
  ]);
  return {
    student: {
      admissionYear: profile?.admission_year as number | null | undefined,
      trackIds: profile?.track_ids as string[] | null | undefined,
    },
    records: new Map((history ?? []).map((h) => [h.course_id as string, { category: h.category, trackId: h.track_id }])),
  };
}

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

// ctx 를 넘기면 학번·트랙별 이수구분과 실제 인정 기록을 반영한다(없으면 강의계획서 기본 이수구분).
export function toTodo(row: unknown, ctx?: StudentContext) {
  const t = row as TodoRow;
  const { course, ...rest } = t;
  const record = t.status === "done" && typeof t.courseId === "string" ? ctx?.records.get(t.courseId) : undefined;
  return {
    ...rest,
    course: course
      ? {
          name: course.name,
          credits: Number(course.credits),
          offering: offeringStatus(course.offerings, t.term),
          ...(record ? recordedCategoryFields(record) : categoryFields(course.track_rules, ctx?.student)),
        }
      : null,
  };
}

// 같은 로드맵·학기에 이미 담긴 항목(409 응답의 details 로 원래 위치를 알려 준다)
export async function findDuplicate(
  db: SupabaseClient, roadmapId: string, term: string, match: { courseIds?: string[]; activityId?: string },
) {
  let q = db.from("todos").select("id, course_id, activity_id, term").eq("roadmap_id", roadmapId).eq("term", term);
  if (match.courseIds) q = q.in("course_id", match.courseIds);
  else if (match.activityId) q = q.eq("activity_id", match.activityId);
  else return null;
  const { data } = await q.limit(1).maybeSingle();
  return data ? { todoId: data.id as string, courseId: data.course_id as string | null, activityId: data.activity_id as string | null, term: data.term as string } : null;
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
