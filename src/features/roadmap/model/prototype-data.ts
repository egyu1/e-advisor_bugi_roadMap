import { terms, majors } from "@/mocks/academic.mock";
import { jobsResponse } from "@/mocks/job.mock";
import { meResponse } from "@/mocks/student.mock";
import {
  categoryFor,
  courseDetail,
  coursesResponse,
  courseRecommendationsResponse,
  lessonTitles,
} from "@/mocks/course.mock";
import { roadmapResponse, visibilityResponse } from "@/mocks/roadmap.mock";

export type CourseStatus = "planned" | "in-progress" | "completed";
export type Category = "전필" | "전선" | "교양";
export interface PreviewCourse {
  id: string;
  name: string;
  category: Category;
  credits: number;
  offerings: { term: string; confirmed: boolean }[];
  recommended?: boolean;
  score?: number;
  description?: string;
  evidence?: {
    week: number | null;
    source: string;
    title: string;
    excerpt: string;
  };
}
export interface PlannedCourse {
  courseId: string;
  status: CourseStatus;
}
export interface PreviewSemester {
  id: string;
  creditLimit: number;
  courses: PlannedCourse[];
  memo: string;
  activity?: string;
  activityPlans?: { activityId?: string; title: string; memo: string }[];
}
// 이전 저장본과 선배 로드맵의 단일 활동도 함께 읽습니다.
export function plansFor(
  semester: PreviewSemester,
): NonNullable<PreviewSemester["activityPlans"]> {
  return (
    semester.activityPlans ??
    (semester.activity ? [{ title: semester.activity, memo: "" }] : [])
  );
}

export interface PreviewSettings {
  grade?: 1 | 2;
  track?: string;
  job: string;
  major: string;
  admissionYear: string;
  startTerm: string;
  creditLimit: number;
}
export interface ShareSettings {
  previewId?: string;
  visibility: "private" | "public";
  title: boolean;
  courses: boolean;
  activities: boolean;
  memos: boolean;
}
export interface PreviewState {
  version: 1;
  settings: PreviewSettings;
  title: string;
  semesters: PreviewSemester[];
  share: ShareSettings;
}

const profile = meResponse.profile;
const defaultJob = jobsResponse.items.find(
  (job) => job.id === roadmapResponse.jobId,
)!.name;

export function studentSummary(settings: PreviewSettings) {
  return [
    settings.major + " 전공",
    (settings.grade ?? profile.currentGrade) + "학년",
  ]
    .filter(Boolean)
    .join(" · ");
}

export const COURSES: PreviewCourse[] = coursesResponse.items.map((item) => {
  const detail = courseDetail(item.id);
  const rec = courseRecommendationsResponse.recommendations.find(
    (r) => r.courseId === item.id,
  );
  const week = rec?.evidenceSource.week;
  return {
    ...item,
    category: categoryFor(item.id),
    recommended: !!rec,
    score: rec?.score,
    description: detail.overview ?? undefined,
    evidence: rec?.evidence[0]
      ? {
          week: week ?? null,
          source: rec.evidenceSource.title ?? detail.sourceTitle ?? item.name,
          title: lessonTitles[item.id] ?? item.name,
          excerpt: rec.evidence[0],
        }
      : undefined,
  };
});
const statusMap = {
  planned: "planned",
  in_progress: "in-progress",
  done: "completed",
} as const;
export const INITIAL_STATE: PreviewState = {
  version: 1,
  settings: {
    job: defaultJob,
    major: majors.find((m) => m.id === profile.majorId)!.name,
    admissionYear: String(profile.admissionYear),
    startTerm: roadmapResponse.terms[0].term,
    creditLimit: roadmapResponse.terms[0].creditLimit,
  },
  title: roadmapResponse.title,
  semesters: roadmapResponse.terms.map(
    ({ term, creditLimit, memo, todos }) => ({
      id: term,
      creditLimit,
      memo: memo ?? "",
      courses: todos.flatMap((t) =>
        t.type === "course"
          ? [{ courseId: t.courseId, status: statusMap[t.status] }]
          : [],
      ),
      activityPlans: todos.flatMap((t) =>
        t.type === "extracurricular"
          ? [
              {
                activityId: t.activityId,
                title: t.activity.title,
                memo: t.memo ?? "",
              },
            ]
          : [],
      ),
    }),
  ),
  share: {
    visibility: visibilityResponse.visibility,
    title: visibilityResponse.showIdentity,
    courses: visibilityResponse.showCourses,
    activities: visibilityResponse.showActivities,
    memos: visibilityResponse.showTermNotes,
  },
};

// 구 저장본 전용. 교육과정 목록에 없는 예전 항목은 새 검색 결과에 노출하지 않는다.
export const archivedCourses: PreviewCourse[] = [
  ["OOP", "객체지향프로그래밍", "전선"],
  ["DL", "디지털논리회로", "전필"],
  ["WR", "사고와 표현", "교양"],
  ["ENG", "대학영어", "교양"],
  ["SOC", "현대사회와 문화", "교양"],
  ["LIN", "리눅스시스템", "전선"],
  ["JAVA", "자바프로그래밍", "전선"],
  ["NET", "컴퓨터네트워크", "전선"],
  ["SEC", "정보보호개론", "전선"],
  ["C", "C 프로그래밍", "전선"],
].map(([id, name, category]) => ({
  id,
  name,
  category: category as Category,
  credits: 3,
  offerings: terms
    .filter((term) => !["NET", "SEC"].includes(id) || term.endsWith("-2"))
    .map((term) => ({ term, confirmed: false })),
}));
export function courseById(id: string): PreviewCourse {
  const course =
    COURSES.find((item) => item.id === id) ??
    archivedCourses.find((item) => item.id === id);
  if (!course) throw new Error(`Unknown preview course: ${id}`);
  return course;
}
export function termLabel(term: string) {
  const [year, semester] = term.split("-");
  return `${year}년 ${semester}학기`;
}
export function nextTerm(term: string) {
  const [year, semester] = term.split("-").map(Number);
  return semester === 1 ? `${year}-2` : `${year + 1}-1`;
}
export function semesterCredits(semester: PreviewSemester) {
  return semester.courses.reduce(
    (total, item) => total + courseById(item.courseId).credits,
    0,
  );
}
export const STATUS_LABELS: Record<CourseStatus, string> = {
  planned: "계획",
  "in-progress": "수강 중",
  completed: "이수 완료",
};
