import { PagePlaceholder } from "@/components/layout/PagePlaceholder";
import { ROUTES } from "@/constants/routes";

export default function CareerTracksPage() {
  return (
    <PagePlaceholder
      headerType="app"
      activeNavHref={ROUTES.ROADMAP}
      badge="진로 탐색 · 트랙"
      title="트랙 탐색 및 추천"
      description="관심 분야에 맞는 전공 트랙을 탐색하고 추천 결과를 확인하는 화면입니다."
      sections={[
        "트랙 목록 및 필터 영역",
        "관심사 기반 트랙 추천 결과 영역",
        "트랙 상세 설명 및 선택 액션 영역",
      ]}
      relatedLinks={[
        { label: "직무 탐색", href: ROUTES.CAREER_JOBS },
        { label: "01 진로와 학업 조건", href: ROUTES.CAREER_SETUP },
        { label: "05 선배 로드맵", href: ROUTES.SENIOR_ROADMAPS },
      ]}
    />
  );
}
