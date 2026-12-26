import { PagePlaceholder } from "@/components/layout/PagePlaceholder";
import { ROUTES } from "@/constants/routes";

export default function PortfolioPage() {
  return (
    <PagePlaceholder
      headerType="app"
      activeNavHref={ROUTES.PORTFOLIO}
      badge="08 내 포트폴리오"
      title="내 포트폴리오"
      description="이수 과목, 프로젝트, 비교과 활동과 외부 링크를 정리하고 편집하는 화면입니다. (링크 오류 상태 포함)"
      sections={[
        "포트폴리오 기본 정보 및 목표 직무 소개 영역",
        "주요 이수 과목 · 비교과 · 프로젝트 항목 편집 영역",
        "외부 링크(GitHub/블로그 등) 등록 및 링크 오류 안내 영역",
        "미리보기 이동 액션 영역",
      ]}
      relatedLinks={[
        { label: "09 포트폴리오 미리보기", href: ROUTES.PORTFOLIO_PREVIEW },
        { label: "07 이수 현황", href: ROUTES.ROADMAP_PROGRESS },
        { label: "02 내 진로로드맵", href: ROUTES.ROADMAP },
      ]}
    />
  );
}
