import { PagePlaceholder } from "@/components/layout/PagePlaceholder";
import { ROUTES } from "@/constants/routes";

export default function RoadmapCoursesPage() {
  return (
    <PagePlaceholder
      headerType="app"
      activeNavHref={ROUTES.ROADMAP}
      badge="03 과목 검색과 추천"
      title="과목 검색과 추천"
      description="목표 직무와 개설 학기 조건에 맞는 과목을 검색·추천받고 강의계획서 발췌를 확인해 학기에 담는 화면입니다."
      sections={[
        "과목 검색 입력 및 필터(부족 이수구분 우선 · 선택 학기 개설 과목만)",
        "직무 기반 추천 과목 목록 및 추천 근거 영역",
        "강의계획서 발췌 펼침 상세 영역",
        "추천 대기/실패 상태 및 학기 담기 액션 영역",
      ]}
      relatedLinks={[
        { label: "02 내 진로로드맵", href: ROUTES.ROADMAP },
        { label: "04 직무 관련 비교과 추천", href: ROUTES.ROADMAP_ACTIVITIES },
      ]}
    />
  );
}
