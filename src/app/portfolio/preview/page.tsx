import { PagePlaceholder } from "@/components/layout/PagePlaceholder";
import { ROUTES } from "@/constants/routes";

export default function PortfolioPreviewPage() {
  return (
    <PagePlaceholder
      headerType="app"
      activeNavHref={ROUTES.PORTFOLIO}
      badge="09 포트폴리오 미리보기"
      title="포트폴리오 미리보기"
      description="상담용 / 취업용 레이아웃을 전환해 미리보고 PDF를 생성·다운로드하는 화면입니다."
      sections={[
        "상담용 / 취업용 미리보기 모드 전환 영역",
        "포트폴리오 문서 미리보기 캔버스 영역",
        "PDF 생성 · 대기 · 준비 완료 · 오류 상태 안내 영역",
      ]}
      relatedLinks={[
        { label: "08 내 포트폴리오 편집", href: ROUTES.PORTFOLIO },
        { label: "02 내 진로로드맵", href: ROUTES.ROADMAP },
      ]}
    />
  );
}
