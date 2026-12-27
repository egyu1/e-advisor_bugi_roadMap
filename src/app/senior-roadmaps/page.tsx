import { PagePlaceholder } from "@/components/layout/PagePlaceholder";
import { ROUTES } from "@/constants/routes";

export default function SeniorRoadmapsPage() {
  return (
    <PagePlaceholder
      headerType="app"
      activeNavHref={ROUTES.SENIOR_ROADMAPS}
      badge="05 선배 로드맵"
      title="선배 로드맵"
      description="공개된 선배의 진로로드맵을 직무·전공별로 둘러보고 내 로드맵으로 복사하는 화면입니다."
      sections={[
        "직무 · 전공 · 학번 필터 및 검색 영역",
        "선배 로드맵 카드 목록 및 상세 미리보기 영역",
        "내 로드맵으로 복사 및 복사 완료 안내 영역",
      ]}
      relatedLinks={[
        { label: "01 진로와 학업 조건", href: ROUTES.CAREER_SETUP },
        { label: "02 내 진로로드맵", href: ROUTES.ROADMAP },
      ]}
    />
  );
}
