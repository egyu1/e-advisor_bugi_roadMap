// 학기 코드("2027-1") 관련 공통 처리.
//
// 개설 정보 정책(팀장 결정, 2026-12-28): 과거 자료에서 같은 학기(1학기/2학기)에 개설된 과목은
// 이후 연도의 같은 학기에도 개설되는 것으로 본다. 단, 학교가 확정한 것이 아니므로
// 응답에서 "listed"(자료에 그 학기가 있음)와 "expected"(같은 학기 기준 예상)를 구분해 준다.

import type { SupabaseClient } from "@supabase/supabase-js";

export type Offering = { term: string; section?: string | null; confirmed: boolean; times?: unknown[] };
export type OfferingStatus = "listed" | "expected" | "none";

export function semesterOf(term: string): "1" | "2" {
  return term.slice(-1) as "1" | "2";
}

export function offeringStatus(offerings: Offering[] | null | undefined, term: string): OfferingStatus {
  const list = offerings ?? [];
  if (list.some((o) => o.term === term)) return "listed";
  if (list.some((o) => semesterOf(o.term) === semesterOf(term))) return "expected";
  return "none";
}

// term 에 개설(자료상 또는 같은 학기 예상)되는 과목 코드 목록.
// 과목 수가 적어(수십~수백 개) 전체 개설 정보를 읽어 코드에서 거른다.
export async function courseIdsOfferedIn(
  db: SupabaseClient,
  term: string,
): Promise<{ ids: string[] } | { error: string }> {
  const { data, error } = await db.from("courses").select("id, offerings");
  if (error) return { error: error.code };
  return {
    ids: data
      .filter((c) => offeringStatus(c.offerings as Offering[], term) !== "none")
      .map((c) => c.id as string),
  };
}

export function compareTerms(a: string, b: string): number {
  return a.localeCompare(b);
}

// 담거나 옮기려는 과목 중 term 에 개설되지 않는(자료에도 같은 학기 예상에도 없는) 과목.
// 422(course_not_offered) 응답의 details.courses 로 쓴다.
export type NotOffered = { courseId: string; name: string; offeredSemesters: ("1" | "2")[] };

export function notOfferedIn(
  courses: { id: string; name: string; offerings: unknown }[],
  term: string,
): NotOffered[] {
  return courses
    .filter((c) => offeringStatus(c.offerings as Offering[], term) === "none")
    .map((c) => ({
      courseId: c.id,
      name: c.name,
      offeredSemesters: [...new Set(((c.offerings as Offering[] | null) ?? []).map((o) => semesterOf(o.term)))].sort(),
    }));
}

export function notOfferedMessage(list: NotOffered[], term: string): string {
  const [year, semester] = term.split("-");
  const names = list.map((c) => c.name).join(", ");
  return `${year}년 ${semester}학기에 개설되지 않는 과목입니다: ${names}`;
}

// 지금 학년도(KST 기준). 1~2월은 전년도 2학기로 본다.
export function currentAcademicYear(now = new Date()): number {
  const [year, month] = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit" })
    .format(now)
    .split("-")
    .map(Number);
  return month >= 3 ? year : year - 1;
}

// 학생이 term 학기에 몇 학년인지(1~4로 제한). 현재 학년이 있으면 그 기준, 없으면 입학 연도 기준.
// 휴학·편입은 반영하지 못한다.
export function gradeAtTerm(
  term: string,
  profile: { currentGrade: number | null; admissionYear: number | null },
  now = new Date(),
): number | null {
  const termYear = Number(term.slice(0, 4));
  let grade: number;
  if (profile.currentGrade) grade = profile.currentGrade + (termYear - currentAcademicYear(now));
  else if (profile.admissionYear) grade = termYear - profile.admissionYear + 1;
  else return null;
  return Math.min(4, Math.max(1, grade));
}
