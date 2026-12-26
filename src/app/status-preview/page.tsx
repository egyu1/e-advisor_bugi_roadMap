import { PagePlaceholder } from "@/components/layout/PagePlaceholder";
import { ROUTES } from "@/constants/routes";

export default function StatusPreviewPage() {
  return (
    <PagePlaceholder
      headerType="start"
      locationLabel="한성대학교 / 상태 미리보기"
      badge="상태 테스트"
      title="상태 미리보기"
      description="부기로드맵 V2의 전체 화면 및 예외/대기 상태(로그인 오류, 인증 오류, 추천 실패, 저장 실패, PDF 오류 등)를 점검하는 화면입니다."
      sections={[
        "인증 · 가입 예외 상태 (로그인 오류 · 인증 오류) 점검 영역",
        "로드맵 편집 예외 상태 (학점 상한 · 미개설 · 중복 과목 · 저장 실패) 점검 영역",
        "추천 · 포트폴리오 상태 (추천 실패 · 대기 표시 · 링크 오류 · PDF 생성/오류) 점검 영역",
      ]}
      relatedLinks={[
        { label: "시작 화면", href: ROUTES.HOME },
        { label: "로그인", href: ROUTES.LOGIN },
        { label: "회원가입", href: ROUTES.SIGNUP },
        { label: "01 진로와 학업 조건", href: ROUTES.CAREER_SETUP },
        { label: "02 내 진로로드맵", href: ROUTES.ROADMAP },
        { label: "03 과목 검색과 추천", href: ROUTES.ROADMAP_COURSES },
        { label: "04 비교과 추천", href: ROUTES.ROADMAP_ACTIVITIES },
        { label: "05 선배 로드맵", href: ROUTES.SENIOR_ROADMAPS },
        { label: "06 로드맵 공개 설정", href: ROUTES.ROADMAP_SHARE },
        { label: "07 이수 현황", href: ROUTES.ROADMAP_PROGRESS },
        { label: "08 내 포트폴리오", href: ROUTES.PORTFOLIO },
        { label: "09 포트폴리오 미리보기", href: ROUTES.PORTFOLIO_PREVIEW },
      ]}
    />
  );
}
