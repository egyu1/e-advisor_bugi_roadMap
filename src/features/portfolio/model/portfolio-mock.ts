import { majors, jobsResponse } from "@/features/roadmap/model/mock-data";
import {
  splitPortfolio,
  type PortfolioItem,
  type Portfolio,
} from "./portfolio-api";
export const labels = {
  project: "프로젝트",
  award: "수상 내역",
  certificate: "자격증",
};
export type Kind = keyof typeof labels;
export const kinds = Object.keys(labels) as Kind[];
export type Photo = { caption: string; src?: string; fileId?: string };
export type Activity = PortfolioItem & {
  id: string;
  kind: Kind;
  term: string;
  date: string;
  end?: string;
  role?: string;
  team?: string;
  photos?: Photo[];
  file?: { name: string; src?: string; fileId?: string };
  problem?: string;
  result?: string;
  organizer?: string;
  prize?: string;
  projectId?: string;
  entry?: string;
  expires?: string;
  number?: string;
  reason?: string;
};
// 포트폴리오 시안은 로드맵과 다른 학번의 /api/me 예시를 사용한다.
export const portfolioMeResponse = {
  id: "4cad6c49-3448-41f3-b938-444c2a1ea1d2",
  email: "haneul@example.com",
  profile: {
    name: "김하늘",
    majorId: "ce",
    currentGrade: 3,
    admissionYear: 2024,
    trackIds: [],
  },
};
const { profile, email } = portfolioMeResponse;
export const student = {
  name: profile.name,
  email,
  school: "한성대학교",
  major: majors.find((m) => m.id === profile.majorId)!.label,
  grade: profile.currentGrade,
  admissionYear: profile.admissionYear,
  currentTerm: "2026-2",
  job: jobsResponse.items.find((job) => job.id === "backend-developer")!.name,
};
// student·terms 는 포트폴리오 화면을 불러올 때 실제 프로필로 바뀐다(portfolio-store.ts 의 load).
export const terms = Array.from({ length: 6 }, (_, index) => {
  const grade = 2 + Math.floor(index / 2),
    year = student.admissionYear + grade - 1,
    semester = (index % 2) + 1;
  return {
    id: year + "-" + semester,
    year,
    label: grade + "학년 " + semester + "학기",
    subtitle: year + "년 " + semester + "학기",
  };
});
/** 입학 연도 기준 1~4학년 8학기 + 활동에 적힌 그 밖의 학기로 학기 목록을 바꾼다. */
export function setPortfolioTerms(admissionYear: number, extra: string[] = []) {
  const ids = new Set<string>();
  for (let grade = 1; grade <= 4; grade++)
    for (const semester of [1, 2]) ids.add(admissionYear + grade - 1 + "-" + semester);
  extra.forEach((id) => /^\d{4}-[12]$/.test(id) && ids.add(id));
  const next = [...ids].sort().map((id) => {
    const [year, semester] = id.split("-").map(Number);
    const grade = year - admissionYear + 1;
    return {
      id,
      year,
      label: grade >= 1 && grade <= 6 ? grade + "학년 " + semester + "학기" : year + "년 " + semester + "학기",
      subtitle: year + "년 " + semester + "학기",
    };
  });
  terms.splice(0, terms.length, ...next);
}
export const posting = {
  url: "https://jobs.example.com/openings/backend-intern",
  title: "온길　/　백엔드 개발 인턴",
  job: student.job,
  details: {
    "주요 업무": "검색 API 개발 및 데이터 조회 개선",
    "자격 요건": "SQL 활용과 서버 개발 프로젝트 경험",
    "우대 사항": "테스트 작성과 API 문서화 경험",
  },
};
export const initialSnapshot = splitPortfolio(
  {
    id: "882bc032-dcba-4a44-997a-366992a138c2",
    roadmapId: null,
    purpose: "career",
    title: "백엔드 개발 포트폴리오",
    intro:
      "데이터를 조회하는 API를 설계하고, 조건이 달라질 때도 정확한 결과를 돌려주는지 테스트합니다.",
  },
  [
    {
      id: "room",
      kind: "project",
      term: "2025-2",
      title: "빈 강의실 찾기",
      date: "2025-09-01",
      end: "2025-11-20",
      role: "API 설계",
      team: "4인 팀",
      problem:
        "수업이 끝나는 시각부터 강의실을 검색하면 이미 비어 있는 강의실도 결과에서 빠졌습니다.",
      description:
        "강의실 조회 API를 맡아 수업과 검색 시간대가 실제로 겹칠 때만 강의실을 제외하도록 조건을 바꿨습니다. 종료 시각과 시작 시각이 같은 경우를 테스트에 추가했습니다.",
      result:
        "수업이 끝나는 순간에는 검색 결과에 포함되고, 수업 중에는 제외되는 것을 경계값 테스트로 확인했습니다.",
      photos: [
        { caption: "검색 조건 설정" },
        { caption: "빈 강의실 조회 결과" },
      ],
      file: {
        name: "강의실 조회 API 명세.pdf",
        src: "https://example.org/room/api",
      },
      link: "https://example.org/room",
      reason:
        "검색 조건을 개선하고 경계값을 테스트해 검색 API 업무와 잘 맞아요.",
      selected: true,
    },
    {
      id: "bugi",
      kind: "project",
      term: "2026-1",
      title: "부기로드맵",
      date: "2026-03-02",
      end: "2026-06-12",
      role: "백엔드 개발",
      team: "5인 팀",
      problem: "과목 선택 전에 선수 과목을 파악하기 어려웠습니다.",
      description:
        "직무별 추천 과목을 조회하는 API를 만들고 수강 전에 선수 과목을 확인할 수 있도록 했습니다.",
      result: "학기별 계획에서 필요한 선수 과목을 바로 볼 수 있습니다.",
      photos: [{ caption: "직무 선택" }, { caption: "추천 과목 목록" }],
      link: "https://example.org/bugi",
      reason:
        "직무별 과목 추천 API를 설계해 서버 개발 경험을 보여 줄 수 있어요.",
      selected: true,
    },
    {
      id: "food",
      kind: "project",
      term: "2025-1",
      title: "학식 알리미",
      date: "2025-03-01",
      end: "2025-06-01",
      role: "백엔드 개발",
      team: "3인 팀",
      description: "식단 알림 API를 개발했습니다.",
    },
    {
      id: "map",
      kind: "project",
      term: "2027-1",
      title: "캠퍼스 길찾기",
      date: "2027-03-01",
      end: "2027-06-01",
      role: "서버 개발",
      team: "4인 팀",
      description: "캠퍼스 경로 검색을 구현했습니다.",
    },
    {
      id: "show",
      kind: "project",
      term: "2027-2",
      title: "졸업 작품 전시 플랫폼",
      date: "2027-09-01",
      end: "2027-11-01",
      role: "API 설계",
      team: "3인 팀",
      description: "졸업 작품 검색과 전시 API를 설계했습니다.",
    },
    {
      id: "hack",
      kind: "award",
      term: "2025-2",
      title: "교내 해커톤",
      prize: "우수상",
      date: "2025-11-22",
      organizer: "한성대학교",
      team: "팀 수상",
      projectId: "room",
      description:
        "공간 활용 문제를 해결하는 서비스를 제안해 우수상을 받았습니다.",
      selected: true,
    },
    {
      id: "cap",
      kind: "award",
      term: "2026-1",
      title: "캡스톤디자인",
      prize: "대상",
      date: "2026-06-15",
      organizer: "한성대학교",
      team: "팀 수상",
      projectId: "bugi",
      description: "학기별 진로 계획 서비스를 개발했습니다.",
      selected: true,
    },
    {
      id: "innovation",
      kind: "award",
      term: "2025-2",
      title: "캠퍼스 혁신 공모전",
      prize: "최우수상",
      organizer: "한성대학교",
      team: "팀 수상",
      projectId: "room",
      date: "2025-12-02",
      description: "강의실 이용 편의성을 개선했습니다.",
    },
    {
      id: "sw",
      kind: "award",
      term: "2025-2",
      title: "SW 작품 전시회",
      prize: "장려상",
      organizer: "한성대학교",
      team: "팀 수상",
      projectId: "room",
      date: "2025-12-12",
      description: "빈 강의실 검색 서비스를 출품했습니다.",
    },
    {
      id: "sql",
      kind: "certificate",
      term: "2025-1",
      title: "SQL 개발자 (SQLD)",
      organizer: "한국데이터산업진흥원",
      date: "2025-06-13",
      expires: "2027-06-12",
      number: "SQLD-EX-0020",
      link: "https://example.org/cert/1",
      selected: true,
    },
    {
      id: "engineer",
      kind: "certificate",
      term: "2026-2",
      title: "정보처리기사",
      organizer: "한국산업인력공단",
      date: "2026-09-11",
      selected: true,
    },
  ],
);
export const portfoliosResponse: { items: Portfolio[] } = {
  items: [initialSnapshot.portfolio],
};
export const samplePortfolio = portfoliosResponse.items[0];
