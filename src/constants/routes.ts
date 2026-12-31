/**
 * 부기로드맵 V2 전체 화면 흐름 기준 라우트 경로 상수
 * (가입부터 졸업까지 54개 시안 기준)
 */
export const ROUTES = {
  // 시작 및 인증
  HOME: "/",
  LOGIN: "/login",
  SIGNUP: "/signup",
  VERIFY_EMAIL: "/signup/verify",
  PROFILE: "/profile",

  // 진로 · 트랙 탐색 및 학업 조건 설정
  CAREER_TRACKS: "/career/tracks",
  CAREER_JOBS: "/career/jobs",
  CAREER_SETUP: "/career/setup",

  // 내 진로로드맵
  ROADMAP: "/roadmap",
  ROADMAP_COURSES: "/roadmap/courses",
  ROADMAP_ACTIVITIES: "/roadmap/activities",
  ROADMAP_PROGRESS: "/roadmap/progress",
  ROADMAP_SHARE: "/roadmap/share",

  // 선배 로드맵
  SENIOR_ROADMAPS: "/senior-roadmaps",

  // 포트폴리오
  PORTFOLIO: "/portfolio",
  PORTFOLIO_EXPORT: "/portfolio/export",
  PORTFOLIO_PREVIEW: "/portfolio/preview",

  // 상태 미리보기 (테스트/검증용)
  STATUS_PREVIEW: "/status-preview",
} as const;

export type AppRoute = (typeof ROUTES)[keyof typeof ROUTES];

export const MAIN_NAV_ITEMS = [
  { label: "내 로드맵", href: ROUTES.ROADMAP },
  { label: "선배 로드맵", href: ROUTES.SENIOR_ROADMAPS },
  { label: "포트폴리오", href: ROUTES.PORTFOLIO },
] as const;
