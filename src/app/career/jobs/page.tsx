import { PagePlaceholder } from "@/components/layout/PagePlaceholder";
import { ROUTES } from "@/constants/routes";

export default function CareerJobsPage() {
  return (
    <PagePlaceholder
      headerType="app"
      activeNavHref={ROUTES.ROADMAP}
      badge="진로 탐색 · 직무"
      title="직무 탐색"
      description="목표 직무를 검색하고 직무별 핵심 역량과 설명을 비교하는 화면입니다."
      sections={[
        "직무 검색 및 카테고리 필터 영역",
        "직무 카드 목록 및 상세 설명 영역",
      ]}
      relatedLinks={[
        { label: "트랙 탐색", href: ROUTES.CAREER_TRACKS },
        { label: "01 진로와 학업 조건", href: ROUTES.CAREER_SETUP },
      ]}
    />
  );
}
