import { PagePlaceholder } from "@/components/layout/PagePlaceholder";
import { ROUTES } from "@/constants/routes";

export default function VerifyEmailPage() {
  return (
    <PagePlaceholder
      headerType="start"
      locationLabel="한성대학교 / 이메일 확인"
      badge="인증 · 이메일 확인"
      title="이메일 확인 및 인증 완료"
      description="학교 이메일 인증 코드 확인, 인증 완료 및 인증 오류 상태를 처리하는 화면입니다."
      sections={[
        "인증 코드 입력 및 재발송 영역",
        "인증 완료 / 인증 오류 상태 안내 영역",
      ]}
      relatedLinks={[
        { label: "회원가입", href: ROUTES.SIGNUP },
        { label: "내 정보 입력", href: ROUTES.PROFILE },
        { label: "로그인", href: ROUTES.LOGIN },
      ]}
    />
  );
}
