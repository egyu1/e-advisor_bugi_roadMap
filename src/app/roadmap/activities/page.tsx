import { PagePlaceholder } from "@/components/layout/PagePlaceholder";
import { ROUTES } from "@/constants/routes";

export default function RoadmapActivitiesPage() {
  return (
    <PagePlaceholder
      headerType="app"
      activeNavHref={ROUTES.ROADMAP}
      badge="04 직무 관련 비교과 추천"
      title="직무 관련 비교과 추천"
      description="목표 직무에 도움이 되는 비교과 활동을 추천받고 학기별 계획에 추가하는 화면입니다."
      sections={[
        "직무 관련 비교과 추천 목록 영역",
        "비교과 상세 정보 및 학기 지정 추가 액션 영역",
        "계획에 추가된 비교과 활동 확인 영역",
      ]}
      relatedLinks={[
        { label: "02 내 진로로드맵", href: ROUTES.ROADMAP },
        { label: "07 이수 현황", href: ROUTES.ROADMAP_PROGRESS },
        { label: "08 내 포트폴리오", href: ROUTES.PORTFOLIO },
      ]}
    />
  );
}
