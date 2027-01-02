import { jobsResponse, majors } from "../roadmap/model/mock-data";
// 공개 상세의 terms는 DB JSON 그대로 반환된다. 수강 내역과 작성자 등은 로컬 예시로 분리한다.
export const publicRoadmapDetails = [
  {
    id: "9fbcf7f8-7023-4843-9f87-93b1c8436610",
    title: "기초부터 서버 개발까지",
    majorId: "ce",
    jobId: "backend-developer",
    terms: {
      "2025-1": { creditLimit: 18 },
      "2025-2": { creditLimit: 18 },
      "2026-1": { creditLimit: 18 },
    },
  },
  {
    id: "9fbcf7f8-7023-4843-9f87-93b1c8436611",
    title: "데이터베이스 중심 백엔드 계획",
    majorId: "ce",
    jobId: "backend-developer",
    terms: {
      "2025-1": { creditLimit: 18 },
      "2025-2": { creditLimit: 18 },
      "2026-1": { creditLimit: 18 },
    },
  },
];
const items = publicRoadmapDetails.map(({ id, title, majorId, jobId }) => ({
  id,
  title,
  majorId,
  jobId,
}));
export const publicRoadmapsResponse = {
  items,
  total: items.length,
  page: 1,
  pageSize: 20,
};
type SemesterExample = { label: string; courses: string[]; activity?: string };
const examples: Record<
  string,
  {
    author: string;
    description: string;
    semesters: Record<string, SemesterExample>;
  }
> = {
  "9fbcf7f8-7023-4843-9f87-93b1c8436610": {
    author: "선배 A",
    description: "전공 기초 → 웹 서비스 개발 → 프로젝트",
    semesters: {
      "2025-1": { label: "2학년 1학기", courses: ["DS", "OOP"] },
      "2025-2": {
        label: "2학년 2학기",
        courses: ["DB", "ALG"],
        activity: "교내 개발 프로젝트",
      },
      "2026-1": { label: "3학년 1학기", courses: ["OS", "SE"] },
    },
  },
  "9fbcf7f8-7023-4843-9f87-93b1c8436611": {
    author: "선배 B",
    description: "데이터 설계 → 서버 개발 → 서비스 구현",
    semesters: {
      "2025-1": { label: "2학년 1학기", courses: ["DS", "DB"] },
      "2025-2": { label: "2학년 2학기", courses: ["ALG", "NET"] },
      "2026-1": {
        label: "3학년 1학기",
        courses: ["OS", "SE"],
        activity: "웹 서비스 개발 프로젝트",
      },
    },
  },
};
export const SENIOR_ROADMAPS = publicRoadmapsResponse.items.map((item) => {
  const detail = publicRoadmapDetails.find((row) => row.id === item.id)!;
  const { author, description, semesters } = examples[item.id];
  return {
    ...item,
    author,
    description,
    job: jobsResponse.items.find((j) => j.id === item.jobId)?.name ?? "",
    major: majors.find((m) => m.id === item.majorId)?.name ?? "",
    semesters: Object.keys(detail.terms)
      .sort()
      .map((term) => semesters[term]),
  };
});
