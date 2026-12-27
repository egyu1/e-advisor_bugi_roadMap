import { PagePlaceholder } from "@/components/layout/PagePlaceholder";
import { ROUTES } from "@/constants/routes";

export default function LoginPage() {
  return (
    <PagePlaceholder
      headerType="start"
      locationLabel="한성대학교 / 로그인"
      badge="인증 · 로그인"
      title="로그인"
      description="학교 이메일과 비밀번호로 부기로드맵에 로그인하는 화면입니다. (로그인 오류 상태 포함)"
      sections={[
        "학교 이메일 / 비밀번호 입력 폼",
        "로그인 실행 및 로그인 오류 안내 영역",
        "회원가입 이동 링크 영역",
      ]}
      relatedLinks={[
        { label: "시작 화면", href: ROUTES.HOME },
        { label: "회원가입", href: ROUTES.SIGNUP },
        { label: "내 정보", href: ROUTES.PROFILE },
        { label: "01 진로와 학업 조건", href: ROUTES.CAREER_SETUP },
      ]}
    />
  );
}
