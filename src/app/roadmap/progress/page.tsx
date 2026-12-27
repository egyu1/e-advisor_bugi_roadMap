import { PagePlaceholder } from "@/components/layout/PagePlaceholder";
import { ROUTES } from "@/constants/routes";

export default function RoadmapProgressPage() {
  return (
    <PagePlaceholder
      headerType="app"
      activeNavHref={ROUTES.ROADMAP}
      badge="07 이수 현황"
      title="이수 현황"
      description="이수 완료한 교과목과 비교과 기록을 입력하고 졸업요건 달성률을 확인하는 화면입니다."
      sections={[
        "총 학점 · 전공필수 · 전공선택 달성률 요약 영역",
        "학기별 이수 내역 기록 및 완료 처리 영역",
        "부족 이수구분 및 다음 추천 활동 연결 영역",
      ]}
      relatedLinks={[
        { label: "02 내 진로로드맵", href: ROUTES.ROADMAP },
        { label: "04 직무 관련 비교과 추천", href: ROUTES.ROADMAP_ACTIVITIES },
        { label: "08 내 포트폴리오", href: ROUTES.PORTFOLIO },
      ]}
    />
  );
}
