import { PagePlaceholder } from "@/components/layout/PagePlaceholder";
import { ROUTES } from "@/constants/routes";

export default function RoadmapPage() {
  return (
    <PagePlaceholder
      headerType="app"
      activeNavHref={ROUTES.ROADMAP}
      badge="02 내 진로로드맵"
      title="내 진로로드맵"
      description="학기별 과목 배치, 학기 펼침/추가/이동, 학점 상한 확인 및 저장을 수행하는 화면입니다."
      sections={[
        "로드맵 단계 탭 (학기별 계획 · 이수 현황 · 비교과 활동)",
        "학기별 과목 배치 아코디언 (펼치기/접기 · 과목 이동 · 학기 추가)",
        "졸업요건 진행률 요약 및 과목 검색 필터 패널",
        "공유 설정 · 저장(완료/실패) 및 예외 알림(학점 상한·미개설·중복) 영역",
      ]}
      relatedLinks={[
        { label: "01 진로와 학업 조건", href: ROUTES.CAREER_SETUP },
        { label: "03 과목 검색과 추천", href: ROUTES.ROADMAP_COURSES },
        { label: "04 직무 관련 비교과 추천", href: ROUTES.ROADMAP_ACTIVITIES },
        { label: "06 로드맵 공개 설정", href: ROUTES.ROADMAP_SHARE },
        { label: "07 이수 현황", href: ROUTES.ROADMAP_PROGRESS },
      ]}
    />
  );
}
