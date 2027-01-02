import { terms } from "./mock-data";

const fall = terms.filter((term) => term.endsWith("-2"));
function course(
  id: string,
  name: string,
  offered = terms,
  overview: string | null = null,
  weeklyPlan: { week: number; content: string }[] = [],
) {
  return {
    id,
    name,
    credits: 3,
    offerings: offered.map((term) => ({ term, confirmed: true })),
    overview,
    skills: [],
    keywords: [],
    sourceTitle: name + " 수업계획서",
    pdf: null,
    weeklyPlan,
  };
}
// GET /api/courses/[id]
export const courseDetails = [
  course("DS", "자료구조"),
  course("OOP", "객체지향프로그래밍"),
  course("DL", "디지털논리회로"),
  course("WR", "사고와 표현"),
  course("ENG", "대학영어"),
  course("SOC", "현대사회와 문화"),
  course(
    "ALG",
    "알고리즘",
    ["2026-2"],
    "문제 해결을 위한 알고리즘의 설계와 분석을 학습합니다.",
  ),
  course(
    "DB",
    "데이터베이스",
    terms,
    "관계형 데이터베이스의 설계와 질의를 학습합니다.",
  ),
  course("LIN", "리눅스시스템"),
  course("JAVA", "자바프로그래밍"),
  course("OS", "운영체제"),
  course("SE", "소프트웨어공학"),
  course("CLOUD", "클라우드 컴퓨팅"),
  course(
    "NET",
    "컴퓨터네트워크",
    fall,
    "HTTP와 TCP/IP를 학습합니다. 백엔드 서비스의 요청·응답 흐름을 이해하는 데 연결됩니다.",
    [
      {
        week: 7,
        content:
          "HTTP 요청 메시지와 응답 메시지의 구조를 알아보고, 클라이언트와 서버 사이의 통신 흐름을 학습합니다.",
      },
    ],
  ),
  course(
    "SEC",
    "정보보호개론",
    fall,
    "정보보호의 기초 개념과 안전한 서비스 운영을 학습합니다.",
  ),
  course(
    "WEB",
    "웹프로그래밍",
    terms,
    "웹의 기본 구조와 웹 애플리케이션 구현을 학습합니다.",
    [
      {
        week: 5,
        content:
          "브라우저의 사용자 입력을 처리하고 서버와 데이터를 주고받는 웹 애플리케이션을 구현합니다.",
      },
    ],
  ),
  course("C", "C 프로그래밍"),
];
export function courseDetail(id: string) {
  const detail = courseDetails.find((item) => item.id === id);
  if (!detail) throw Error("Unknown course: " + id);
  return detail;
}
// GET /api/courses (첫 페이지)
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
  pageSize: 20,
};

// POST /api/courses/recommend
export const courseRecommendationsResponse = {
  fallback: true,
  recommendations: (
    [
      ["NET", 0.94],
      ["SEC", 0.85],
      ["WEB", 0.78],
    ] as const
  ).map(([id, score]) => {
    const { name, credits, weeklyPlan, sourceTitle } = courseDetail(id);
    return {
      courseId: id,
      name,
      credits,
      score,
      reason: null,
      evidence: weeklyPlan.length
        ? weeklyPlan.map((w) => w.content)
        : [courseDetail(id).overview ?? name],
      evidenceSource: { title: sourceTitle, week: weeklyPlan[0]?.week ?? null },
    };
  }),
};

// 이수구분과 주차별 소제목은 현재 API에 없는 화면용 정보.
export function categoryFor(id: string) {
  if (["DS", "DL", "ALG", "OS"].includes(id)) return "전필";
  if (["WR", "ENG", "SOC"].includes(id)) return "교양";
  return "전선";
}
export const lessonTitles: Record<string, string> = {
  NET: "HTTP 요청과 응답",
  WEB: "웹 애플리케이션의 구조",
};
