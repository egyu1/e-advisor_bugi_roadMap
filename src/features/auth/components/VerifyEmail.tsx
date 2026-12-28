"use client";

import { useSearchParams } from "next/navigation";
import { EntryShell } from "@/components/layout/EntryShell";
import { ButtonLink } from "@/components/ui/advisor";
import { ROUTES } from "@/constants/routes";
import { AuthResult } from "./AuthResult";

export function VerifyEmail() {
  const params = useSearchParams();
  if (params.get("state") === "complete")
    return <AuthResult kind="complete" preview />;
  if (params.get("state") === "expired")
    return <AuthResult kind="confirm-error" preview />;
  const preview = params.get("sent") !== "1";
  return (
    <EntryShell
      section="이메일 확인"
      title="메일함을 확인해 주세요"
      description={
        <>
          가입 가능한 주소라면 확인 메일을 보냈어요.
          <br />
          메일 속 링크를 열어 가입을 완료하세요.
        </>
      }
    >
      {preview && (
        <ButtonLink
          variant="primary"
          href={`${ROUTES.VERIFY_EMAIL}?state=complete&preview=1`}
        >
          인증 링크 열기 · 예시
        </ButtonLink>
      )}
      <ButtonLink
        variant={preview ? "secondary" : "primary"}
        href={ROUTES.LOGIN}
      >
        로그인으로
      </ButtonLink>
      <p className="entry-preview-note">
        {preview
          ? "이 화면은 미리보기입니다. 실제 메일 발송이나 계정 인증을 수행하지 않습니다."
          : "메일함에서 실제 인증 링크를 열어 주세요. 메일이 보이지 않으면 스팸함도 확인해 주세요."}
      </p>
    </EntryShell>
  );
}
