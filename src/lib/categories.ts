// 과목 이수구분(전공필수·전공선택·교양·일반선택) 판단.
//
// courses.track_rules 는 [{ admissionYear?, trackId?, category, source? }] 배열이다.
// - admissionYear·trackId 가 없는 항목은 "기본 이수구분"으로 모든 학번·트랙에 적용한다.
//   지금 값은 강의계획서의 이수구분으로 채웠다(source: "syllabus", scripts/seed-course-categories.mjs,
//   팀장 결정 2027-01-02, 나중에 다시 확인). 트랙 전용 과목의 전공필수는 { trackId, major_required } +
//   기본 major_elective 로 넣어, 다른 트랙 학생에게는 전공선택이 된다.
//   전공기초는 졸업요건에 따로 칸이 없어 일단 전공선택으로 넣었다(확인 필요).
// - 학번·트랙별로 다른 과목이 확인되면 그 과목에만 admissionYear/trackId 가 있는 항목을 추가한다.
// 우선순위: 학번+트랙 일치 > 학번만 일치 > 트랙만 일치 > 기본.
//
// 졸업요건의 전공필수는 트랙별로 집계하므로(graduation_progress 뷰), 기본 규칙으로 전공필수가 된 과목은
// 학생의 첫 번째 트랙으로 인정한다. 트랙을 저장하지 않은 학생이면 trackId 는 null 이다.

export const CREDIT_CATEGORIES = ["major_required", "major_elective", "general", "other"] as const;
export type CreditCategory = (typeof CREDIT_CATEGORIES)[number];

export const CATEGORY_NAMES: Record<CreditCategory, string> = {
  major_required: "전공필수",
  major_elective: "전공선택",
  general: "교양",
  other: "일반선택",
};

// 트랙별로 집계하는 이수구분
const TRACK_SCOPED: ReadonlySet<CreditCategory> = new Set(["major_required"]);

export type TrackRule = { admissionYear?: number; trackId?: string | null; category?: string; source?: string };

export function isCreditCategory(value: unknown): value is CreditCategory {
  return typeof value === "string" && (CREDIT_CATEGORIES as readonly string[]).includes(value);
}

export type Student = { admissionYear?: number | null; trackIds?: string[] | null };

export function resolveCategory(
  rules: unknown,
  student: Student = {},
): { category: CreditCategory; trackId: string | null } | null {
  if (!Array.isArray(rules)) return null;
  const year = student.admissionYear ?? null;
  const tracks = student.trackIds ?? [];
  const valid = (rules as TrackRule[]).filter((r) => r && isCreditCategory(r.category));
  const yearOk = (r: TrackRule) => r.admissionYear !== undefined && r.admissionYear === year;
  const trackOk = (r: TrackRule) => !!r.trackId && tracks.includes(r.trackId);
  const noYear = (r: TrackRule) => r.admissionYear === undefined;
  const noTrack = (r: TrackRule) => !r.trackId;

  const rule =
    valid.find((r) => yearOk(r) && trackOk(r)) ??
    valid.find((r) => yearOk(r) && noTrack(r)) ??
    valid.find((r) => noYear(r) && trackOk(r)) ??
    valid.find((r) => noYear(r) && noTrack(r));
  if (!rule) return null;

  const category = rule.category as CreditCategory;
  const trackId = rule.trackId ?? (TRACK_SCOPED.has(category) ? (tracks[0] ?? null) : null);
  return { category, trackId };
}

// 응답용: { creditCategory, creditCategoryName, creditTrack } (판단할 수 없으면 모두 null)
//   creditCategory: major_required / major_elective / general / other (이수 완료 처리의 creditCategory 와 같은 값)
//   creditTrack: 그 이수구분으로 인정할 트랙(트랙별 전공필수일 때), 트랙과 무관하면 null
export function categoryFields(rules: unknown, student?: Student) {
  const resolved = resolveCategory(rules, student);
  return {
    creditCategory: resolved?.category ?? null,
    creditCategoryName: resolved ? CATEGORY_NAMES[resolved.category] : null,
    creditTrack: resolved?.trackId ?? null,
  };
}

// 이미 인정받은 이수 기록(course_history)이 있으면 그 값을 응답 형식으로
export function recordedCategoryFields(record: { category: unknown; trackId?: unknown }) {
  const category = isCreditCategory(record.category) ? record.category : null;
  return {
    creditCategory: category,
    creditCategoryName: category ? CATEGORY_NAMES[category] : null,
    creditTrack: typeof record.trackId === "string" ? record.trackId : null,
  };
}

// 강의계획서 "3학점_전공필수" 같은 값 → 기본 이수구분
export function categoryFromSyllabus(creditType: unknown): CreditCategory | null {
  if (typeof creditType !== "string") return null;
  if (creditType.includes("전공필수")) return "major_required";
  if (creditType.includes("전공선택") || creditType.includes("전공기초")) return "major_elective";
  if (creditType.includes("교양")) return "general";
  if (creditType.includes("일반선택")) return "other";
  return null;
}
