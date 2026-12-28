import { EntryShell } from "@/components/layout/EntryShell";
import { ButtonLink } from "@/components/ui/advisor";
import { ROUTES } from "@/constants/routes";

export function Landing() {
  return (
    <EntryShell
      section="시작"
      home
      title={
        <>
          부기랑 함께,
          <br />내 진로를 그려봐!
        </>
      }
      description="한성대학교 학생을 위한 학기별 진로 설계"
    >
      <ButtonLink variant="primary" href={ROUTES.LOGIN}>
        로그인
      </ButtonLink>
      <ButtonLink href={ROUTES.SIGNUP}>회원가입</ButtonLink>
    </EntryShell>
  );
}
