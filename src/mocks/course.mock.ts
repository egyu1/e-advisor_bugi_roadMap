import { catalogMajorId, majorCatalog } from "@/mocks/data/major-catalog";
import { majors, terms } from "@/mocks/academic.mock";

export const catalogMajor = majors.find(
  (major) => major.id === catalogMajorId,
)!;

// 학습 내용과 발췌문은 추천 흐름을 위한 예시다.
const examples: Record<
  string,
  { overview: string; week?: number; topic?: string; excerpt?: string }
> = {
  V024003: {
    overview: "브라우저 화면 구성과 웹 서비스의 통신 흐름을 학습합니다.",
    week: 5,
    topic: "웹 애플리케이션의 구조",
    excerpt: "사용자 입력을 처리하고 서버에서 받은 데이터를 화면에 표시합니다.",
  },
  V020017: {
    overview: "소켓과 프로토콜을 활용해 네트워크 프로그램을 개발합니다.",
    week: 7,
    topic: "클라이언트와 서버",
    excerpt: "클라이언트의 요청을 받아 응답을 돌려주는 서버를 구현합니다.",
  },
  V024004: {
    overview: "웹 서버 요청 처리와 API 설계를 실습합니다.",
    week: 6,
    topic: "요청 처리",
    excerpt: "요청을 처리하고 데이터베이스와 연동하는 API를 작성합니다.",
  },
  V020012: { overview: "관계형 데이터베이스 설계와 SQL 질의를 연습합니다." },
  V020010: {
    overview: "문제 해결을 위한 알고리즘의 설계와 분석을 학습합니다.",
  },
  V020020: {
    overview: "시스템 보안의 기본 개념과 안전한 서비스 운영을 학습합니다.",
  },
};
export const courseDetails = majorCatalog.map(
  ([id, name, , credits, semesters]) => {
    const example = examples[id];
    return {
      id,
      name,
      credits,
      offerings: terms
        .filter((term) => semesters.includes(term.slice(-1)))
        .map((term) => ({ term, confirmed: false })),
      overview: example?.overview ?? null,
      skills: [],
      keywords: [],
      sourceTitle: example ? name + " 수업계획서" : null,
      pdf: null,
      weeklyPlan:
        example?.week && example.excerpt
          ? [{ week: example.week, content: example.excerpt }]
          : [],
    };
  },
);
export function courseDetail(id: string) {
  const item = courseDetails.find((c) => c.id === id);
  if (!item) throw Error("Unknown course: " + id);
  return item;
}
const items = courseDetails.map(({ id, name, credits, offerings }) => ({
  id,
  name,
  credits,
  offerings,
}));
export const coursesResponse = {
  items,
  total: items.length,
  page: 1,
  pageSize: 50,
};
export const courseRecommendationsResponse = {
  fallback: true,
  recommendations: (
    [
      ["V020017", 0.94],
      ["V024003", 0.92],
      ["V020010", 0.89],
      ["V024004", 0.87],
      ["V020012", 0.84],
      ["V020020", 0.78],
    ] as const
  ).map(([courseId, score]) => {
    const { name, credits, weeklyPlan, sourceTitle, overview } =
      courseDetail(courseId);
    return {
      courseId,
      name,
      credits,
      score,
      reason: null,
      evidence: [weeklyPlan[0]?.content ?? overview ?? name],
      evidenceSource: { title: sourceTitle, week: weeklyPlan[0]?.week ?? null },
    };
  }),
};
export function categoryFor(id: string) {
  return majorCatalog.find((row) => row[0] === id)![2];
}
export const lessonTitles = Object.fromEntries(
  Object.entries(examples).map(([id, e]) => [id, e.topic]),
);
