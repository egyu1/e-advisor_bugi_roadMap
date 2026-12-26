import { PagePlaceholder } from "@/components/layout/PagePlaceholder";
import { ROUTES } from "@/constants/routes";

export default function ProfilePage() {
  return (
    <PagePlaceholder
      headerType="app"
      badge="내 정보"
      title="내 정보"
      description="전공, 학년, 입학년도 등 학업 기본 정보를 확인하고 수정하는 화면입니다."
      sections={[
        "학생 기본 프로필(전공 · 학년 · 학번) 영역",
        "적용 졸업요건 및 목표 진로 요약 영역",
      ]}
      relatedLinks={[
        { label: "트랙 탐색", href: ROUTES.CAREER_TRACKS },
        { label: "01 진로와 학업 조건", href: ROUTES.CAREER_SETUP },
        { label: "02 내 진로로드맵", href: ROUTES.ROADMAP },
      ]}
    />
  );
}
