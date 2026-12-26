import { PagePlaceholder } from "@/components/layout/PagePlaceholder";
import { ROUTES } from "@/constants/routes";

export default function CareerSetupPage() {
  return (
    <PagePlaceholder
      headerType="app"
      activeNavHref={ROUTES.ROADMAP}
      badge="01 진로와 학업 조건"
      title="진로와 학업 조건"
      description="목표 직무를 고르고 계획을 시작할 학기와 적용할 졸업요건을 확인하는 화면입니다."
      sections={[
        "목표 직무 검색 및 선택 요약 영역",
        "학업 조건 (전공 · 시작 학기 · 적용 졸업요건 · 학점 상한) 영역",
        "계획 시작 방법 (새 계획 / 선배 로드맵 참고) 및 로드맵 만들기 액션 영역",
        "학년별 추천 / 상태 테스트 보조 액션 영역",
      ]}
      relatedLinks={[
        { label: "02 내 진로로드맵", href: ROUTES.ROADMAP },
        { label: "05 선배 로드맵", href: ROUTES.SENIOR_ROADMAPS },
        { label: "트랙 탐색", href: ROUTES.CAREER_TRACKS },
        { label: "직무 탐색", href: ROUTES.CAREER_JOBS },
      ]}
    />
  );
}
