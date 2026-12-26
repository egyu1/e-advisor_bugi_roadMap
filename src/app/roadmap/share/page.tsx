import { PagePlaceholder } from "@/components/layout/PagePlaceholder";
import { ROUTES } from "@/constants/routes";

export default function RoadmapSharePage() {
  return (
    <PagePlaceholder
      headerType="app"
      activeNavHref={ROUTES.ROADMAP}
      badge="06 로드맵 공개 설정"
      title="로드맵 공개 설정"
      description="내 로드맵의 공개/비공개 상태를 전환하고 공유 링크를 복사하는 화면입니다."
      sections={[
        "공개 범위 설정 (공개 / 비공개) 토글 영역",
        "공유 링크 생성 · 복사 완료 상태 안내 영역",
      ]}
      relatedLinks={[
        { label: "02 내 진로로드맵", href: ROUTES.ROADMAP },
        { label: "05 선배 로드맵", href: ROUTES.SENIOR_ROADMAPS },
      ]}
    />
  );
}
