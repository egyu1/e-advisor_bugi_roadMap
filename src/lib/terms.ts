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
