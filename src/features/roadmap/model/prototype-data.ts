import { jobsResponse, majors, meResponse, terms as TERMS } from "./mock-data";

export type CourseStatus = "planned" | "in-progress" | "completed";
export type Category = "전필" | "전선" | "교양";
export interface PreviewCourse {
  id: string;
  name: string;
  category: Category;
  credits: number;
  count?: number;
  terms: string[];
  recommended?: boolean;
  description?: string;
  evidence?: { week: number; title: string; excerpt: string };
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
}
export interface PreviewSettings {
  job: string;
  major: string;
  admissionYear: string;
  startTerm: string;
  creditLimit: number;
}
export interface ShareSettings {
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
const defaultJob = jobsResponse.items[0].name;

export function studentSummary(settings: PreviewSettings) {
  return [settings.major + " 전공", profile.currentGrade && profile.currentGrade + "학년"]
    .filter(Boolean).join(" · ");
}

export const COURSES: PreviewCourse[] = [
  {
    id: "data-structures",
    name: "자료구조",
    category: "전필",
    credits: 3,
    terms: TERMS,
  },
  {
    id: "oop",
    name: "객체지향프로그래밍",
    category: "전선",
    credits: 3,
    terms: TERMS,
  },
  {
    id: "digital-logic",
    name: "디지털논리회로",
    category: "전필",
    credits: 3,
    terms: TERMS,
  },
  {
    id: "general-three",
    name: "외 3과목",
    category: "교양",
    credits: 9,
    count: 3,
    terms: TERMS,
  },
  {
    id: "algorithms",
    name: "알고리즘",
    category: "전필",
    credits: 3,
    terms: TERMS,
    description: "문제 해결을 위한 알고리즘의 설계와 분석을 학습합니다.",
  },
  {
    id: "database",
    name: "데이터베이스",
    category: "전선",
    credits: 3,
    terms: TERMS,
    description: "관계형 데이터베이스의 설계와 질의를 학습합니다.",
  },
  {
    id: "elective-two",
    name: "외 2과목",
    category: "전선",
    credits: 6,
    count: 2,
    terms: TERMS,
  },
  {
    id: "operating-systems",
    name: "운영체제",
    category: "전필",
    credits: 3,
    terms: TERMS,
  },
  {
    id: "software-engineering",
    name: "소프트웨어공학",
    category: "전선",
    credits: 3,
    terms: TERMS,
  },
  {
    id: "elective-one",
    name: "외 1과목",
    category: "전선",
    credits: 3,
    terms: TERMS,
    count: 1,
  },
  {
    id: "networks",
    name: "컴퓨터네트워크",
    category: "전선",
    credits: 3,
    terms: ["2027-2", "2028-2"],
    recommended: true,
    description:
      "HTTP와 TCP/IP를 학습합니다. 백엔드 서비스의 요청·응답 흐름을 이해하는 데 연결됩니다.",
    evidence: {
      week: 7,
      title: "HTTP 요청과 응답",
      excerpt:
        "HTTP 요청 메시지와 응답 메시지의 구조를 알아보고, 클라이언트와 서버 사이의 통신 흐름을 학습합니다.",
    },
  },
  {
    id: "security",
    name: "정보보호개론",
    category: "전선",
    credits: 3,
    terms: ["2027-2", "2028-2"],
    recommended: true,
    description: "정보보호의 기초 개념과 안전한 서비스 운영을 학습합니다.",
  },
  {
    id: "web",
    name: "웹프로그래밍",
    category: "전선",
    credits: 3,
    terms: TERMS,
    recommended: true,
    description: "웹의 기본 구조와 웹 애플리케이션 구현을 학습합니다.",
    evidence: {
      week: 5,
      title: "웹 애플리케이션의 구조",
      excerpt:
        "브라우저의 사용자 입력을 처리하고 서버와 데이터를 주고받는 웹 애플리케이션을 구현합니다.",
    },
  },
];

export const INITIAL_STATE: PreviewState = {
  version: 1,
  settings: {
    job: defaultJob,
    major: majors.find((major) => major.id === profile.majorId)!.name,
    admissionYear: String(profile.admissionYear),
    startTerm: TERMS[0],
    creditLimit: 18,
  },
  title: `나의 ${defaultJob} 로드맵`,
  semesters: [
    {
      id: "2027-1",
      creditLimit: 18,
      memo: "",
      courses: [
        { courseId: "data-structures", status: "completed" },
        { courseId: "oop", status: "completed" },
        { courseId: "digital-logic", status: "in-progress" },
        { courseId: "general-three", status: "in-progress" },
      ],
    },
    {
      id: "2027-2",
      creditLimit: 18,
      memo: "",
      courses: [
        { courseId: "algorithms", status: "planned" },
        { courseId: "database", status: "planned" },
        { courseId: "elective-two", status: "planned" },
      ],
    },
    {
      id: "2028-1",
      creditLimit: 18,
      memo: "",
      courses: [
        { courseId: "operating-systems", status: "planned" },
        { courseId: "software-engineering", status: "planned" },
        { courseId: "elective-one", status: "planned" },
      ],
    },
  ],
  share: {
    visibility: "private",
    title: true,
    courses: true,
    activities: true,
    memos: false,
  },
};

export function courseById(id: string): PreviewCourse {
  const course = COURSES.find((item) => item.id === id);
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
export function graduationCredits(state: PreviewState) {
  const completed = state.semesters
    .flatMap((semester) => semester.courses)
    .filter((item) => item.status === "completed")
    .map((item) => courseById(item.courseId));
  return {
    total: 28 + completed.reduce((sum, course) => sum + course.credits, 0),
    required:
      3 +
      completed
        .filter((course) => course.category === "전필")
        .reduce((sum, course) => sum + course.credits, 0),
    elective:
      6 +
      completed
        .filter((course) => course.category === "전선")
        .reduce((sum, course) => sum + course.credits, 0),
  };
}
export const STATUS_LABELS: Record<CourseStatus, string> = {
  planned: "계획",
  "in-progress": "수강 중",
  completed: "이수 완료",
};

export const SENIOR_ROADMAPS = [
  {
    id: "senior-a",
    title: "기초부터 서버 개발까지",
    author: "선배 A",
    job: "백엔드 개발자",
    major: "컴퓨터공학",
    description: "전공 기초 → 웹 서비스 개발 → 프로젝트",
    semesters: [
      { label: "2학년 1학기", courses: ["data-structures", "oop"] },
      {
        label: "2학년 2학기",
        courses: ["database", "algorithms"],
        activity: "교내 개발 프로젝트",
      },
      {
        label: "3학년 1학기",
        courses: ["operating-systems", "software-engineering"],
      },
    ],
  },
  {
    id: "senior-b",
    title: "데이터베이스 중심 백엔드 계획",
    author: "선배 B",
    job: "백엔드 개발자",
    major: "컴퓨터공학",
    description: "데이터 설계 → 서버 개발 → 서비스 구현",
    semesters: [
      { label: "2학년 1학기", courses: ["data-structures", "database"] },
      { label: "2학년 2학기", courses: ["algorithms", "networks"] },
      {
        label: "3학년 1학기",
        courses: ["operating-systems", "software-engineering"],
        activity: "웹 서비스 개발 프로젝트",
      },
    ],
  },
];
