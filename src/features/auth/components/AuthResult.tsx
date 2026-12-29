import { EntryShell } from "@/components/layout/EntryShell";
import { ButtonLink } from "@/components/ui/advisor";
import { ROUTES } from "@/constants/routes";

const RESULTS = {
  complete: {
    section: "인증 완료",
    title: "가입을 마쳤어요",
    description: "이제 학업 프로필을 확인하고 진로를 정해 보세요.",
    label: "로그인하기",
    href: ROUTES.LOGIN,
  },
  "confirm-error": {
    section: "인증 오류",
    title: "확인 링크가 만료됐어요",
    description: "새 인증 메일을 요청하거나 다시 가입해 주세요.",
    label: "가입 화면으로",
    href: ROUTES.SIGNUP,
  },
  "login-error": {
    section: "로그인 오류",
    title: "로그인하지 못했어요",
    description: "이메일과 비밀번호를 다시 확인해 주세요.",
    label: "다시 입력",
    href: ROUTES.LOGIN,
  },
};

export function AuthResult({
  kind,
  preview = false,
}: {
  kind: keyof typeof RESULTS;
  preview?: boolean;
}) {
  const result = RESULTS[kind];
  return (
    <EntryShell
      section={result.section}
      title={result.title}
      description={result.description}
      illustration={kind === "complete" ? "campus" : "failure"}
    >
      <ButtonLink variant="primary" href={result.href}>
        {result.label}
      </ButtonLink>
      {preview && (
        <p className="entry-preview-note">
          상태 미리보기입니다. 실제 계정 생성이나 이메일 인증을 수행하지
          않습니다.
        </p>
      )}
    </EntryShell>
  );
}
