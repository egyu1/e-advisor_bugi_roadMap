import { jobsResponse, majors, meResponse } from "./mock-data";
import {
  categoryFor,
  courseDetail,
  coursesResponse,
  courseRecommendationsResponse,
  lessonTitles,
} from "./course-mock";
import { roadmapResponse, visibilityResponse } from "./roadmap-mock";

export type CourseStatus = "planned" | "in-progress" | "completed";
// 이수구분 줄임말. 일선=일반선택, 미정=판단할 자료 없음
export type Category = "전필" | "전선" | "교양" | "일선" | "미정";
export const CATEGORY_LABELS: Record<Category, string> = {
  전필: "전공필수",
  전선: "전공선택",
  교양: "교양",
  일선: "일반선택",
  미정: "이수구분 미정",
};
const CATEGORY_BY_CODE: Record<string, Category> = {
  major_required: "전필",
  major_elective: "전선",
  general: "교양",
  other: "일선",
};
export function categoryFromCode(code: string | null | undefined): Category {
  return (code && CATEGORY_BY_CODE[code]) || "미정";
}
export interface PreviewCourse {
  id: string;
  name: string;
  category: Category;
  credits: number;
  offerings: { term: string; confirmed: boolean }[];
  recommended?: boolean;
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
  todoId?: string;
}
export interface PreviewSemester {
  id: string;
  creditLimit: number;
  courses: PlannedCourse[];
  memo: string;
  activity?: string;
  activityPlans?: {
    activityId?: string;
    title: string;
    memo: string;
    todoId?: string;
    status?: CourseStatus;
  }[];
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
  job: string;
  major: string;
  admissionYear: string;
  startTerm: string;
  creditLimit: number;
}
export interface ShareSettings {
  previewId?: string;
  authorAlias?: string | null;
  visibility: "private" | "public";
  title: boolean;
  courses: boolean;
  activities: boolean;
  memos: boolean;
}
export interface PreviewState {
  version: 1;
  jobId?: string;
  description?: string | null;
  settings: PreviewSettings;
  title: string;
  semesters: PreviewSemester[];
  share: ShareSettings;
}

const profile = meResponse.profile;
const defaultJob = jobsResponse.items.find(
  (job) => job.id === roadmapResponse.jobId,
)!.name;

export function studentSummary(
  settings: PreviewSettings,
  currentGrade: number | null = null,
) {
  return [
    settings.major && settings.major + " 전공",
    currentGrade && currentGrade + "학년",
  ]
    .filter(Boolean)
    .join(" · ");
}

// 아래 SAMPLE_* 는 상태 미리보기(/status-preview) 화면 전용 예시다. 실제 화면은 API 자료를 쓴다.
export const SAMPLE_COURSES: PreviewCourse[] = coursesResponse.items.map((item) => {
  const detail = courseDetail(item.id);
  const rec = courseRecommendationsResponse.recommendations.find(
    (r) => r.courseId === item.id,
  );
  const week = rec?.evidenceSource.week;
  return {
    ...item,
    category: categoryFor(item.id),
    recommended: !!rec,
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
export const SAMPLE_STATE: PreviewState = {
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

export function sampleCourseById(id: string): PreviewCourse {
  const course = SAMPLE_COURSES.find((item) => item.id === id);
  if (!course) throw new Error(`Unknown preview course: ${id}`);
  return course;
}

// 실제 화면의 과목 정보: 로드맵·검색·추천 응답에서 받은 과목을 기억해 두고 꺼내 쓴다.
const courseCache = new Map<string, PreviewCourse>();
export function rememberCourse(
  course: Partial<PreviewCourse> & { id: string },
) {
  const prev = courseCache.get(course.id);
  const next: PreviewCourse = {
    id: course.id,
    name: course.name ?? prev?.name ?? course.id,
    credits: course.credits ?? prev?.credits ?? 0,
    category:
      course.category && course.category !== "미정"
        ? course.category
        : (prev?.category ?? course.category ?? "미정"),
    offerings: course.offerings ?? prev?.offerings ?? [],
    recommended: course.recommended ?? prev?.recommended,
    description: course.description ?? prev?.description,
    evidence: course.evidence ?? prev?.evidence,
  };
  courseCache.set(course.id, next);
  return next;
}
export function courseById(id: string): PreviewCourse {
  return (
    courseCache.get(id) ?? {
      id,
      name: id,
      credits: 0,
      category: "미정",
      offerings: [],
    }
  );
}

export const EMPTY_STATE: PreviewState = {
  version: 1,
  settings: {
    job: "",
    major: "",
    admissionYear: "",
    startTerm: "2027-1",
    creditLimit: 18,
  },
  title: "",
  semesters: [],
  share: {
    visibility: "private",
    title: true,
    courses: true,
    activities: true,
    memos: false,
  },
};
export function termLabel(term: string) {
  const [year, semester] = term.split("-");
  return `${year}년 ${semester}학기`;
}
export function nextTerm(term: string) {
  const [year, semester] = term.split("-").map(Number);
  return semester === 1 ? `${year}-2` : `${year + 1}-1`;
}
export function semesterCredits(
  semester: PreviewSemester,
  lookup: (id: string) => PreviewCourse = courseById,
) {
  return semester.courses.reduce(
    (total, item) => total + lookup(item.courseId).credits,
    0,
  );
}
export const STATUS_LABELS: Record<CourseStatus, string> = {
  planned: "계획",
  "in-progress": "수강 중",
  completed: "이수 완료",
};
