import { PagePlaceholder } from "@/components/layout/PagePlaceholder";
import { ROUTES } from "@/constants/routes";

export default function SignupPage() {
  return (
    <PagePlaceholder
      headerType="start"
      locationLabel="한성대학교 / 회원가입"
      badge="인증 · 회원가입"
      title="회원가입"
      description="한성대학교 학생 계정으로 신규 가입을 진행하는 화면입니다."
      sections={[
        "학교 이메일 · 비밀번호 입력 폼",
        "학번 · 전공 · 학년 기본 정보 입력 영역",
        "인증 메일 발송 및 다음 단계 액션 영역",
      ]}
      relatedLinks={[
        { label: "시작 화면", href: ROUTES.HOME },
        { label: "로그인", href: ROUTES.LOGIN },
        { label: "이메일 확인 · 인증", href: ROUTES.VERIFY_EMAIL },
      ]}
    />
  );
}
