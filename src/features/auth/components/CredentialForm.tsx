"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { EntryShell } from "@/components/layout/EntryShell";
import { Button, ButtonLink, Notice } from "@/components/ui/advisor";
import { ROUTES } from "@/constants/routes";
import { AuthResult } from "./AuthResult";
import { BugiLoading } from "@/components/loading/BugiLoading";

export function CredentialForm({
  mode,
  configured,
}: {
  mode: "login" | "signup";
  configured: boolean;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const signup = mode === "signup";
  const label = signup ? "회원가입" : "로그인";
  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (!configured) {
      setError(
        `${label} 연결이 아직 준비되지 않았습니다. 아래의 미리보기 링크로 화면 흐름을 확인할 수 있어요.`,
      );
      return;
    }
    setPending(true);
    try {
      const response = await fetch(signup ? "/api/signup" : "/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
        signal: AbortSignal.timeout(15000),
      });
      const result = await response.json();
      if (!response.ok) {
        setError(
          result.error?.message ??
            `${label} 요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.`,
        );
        return;
      }
      setPassword("");
      router.push(
        signup && result.needsEmailConfirmation
          ? `${ROUTES.VERIFY_EMAIL}?sent=1`
          : ROUTES.PROFILE,
      );
      router.refresh();
    } catch {
      setError(
        "서버에 연결하지 못했습니다. 연결 상태를 확인하고 다시 시도해 주세요.",
      );
    } finally {
      setPending(false);
    }
  }
  if (!signup && params.get("error") === "confirm")
    return <AuthResult kind="confirm-error" />;
  return (
    <EntryShell
      section={label}
      title={signup ? "부기로드맵 시작하기" : "다시 만나서 반가워요"}
      description={
        signup
          ? "이메일 확인 후 계정을 사용할 수 있어요."
          : "계정 정보를 확인하고 내 계획을 이어가세요."
      }
    >
      <form
        className="entry-form"
        onSubmit={submit}
        aria-label={label}
        aria-busy={pending}
      >
        <div className="entry-credential-field">
          <label htmlFor={`${mode}-email`}>이메일</label>
          <input
            id={`${mode}-email`}
            className="advisor-input entry-input"
            type="email"
            autoComplete="username"
            placeholder="student@example.com"
            maxLength={254}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            disabled={pending}
          />
        </div>
        <div className="entry-credential-field entry-password">
          <label htmlFor={`${mode}-password`}>비밀번호</label>
          <input
            id={`${mode}-password`}
            className="advisor-input entry-input"
            type={showPassword ? "text" : "password"}
            autoComplete={signup ? "new-password" : "current-password"}
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={signup ? 8 : undefined}
            maxLength={signup ? 72 : undefined}
            required
            disabled={pending}
            aria-describedby={signup ? "signup-password-help" : undefined}
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            aria-label={showPassword ? "비밀번호 숨기기" : "비밀번호 표시"}
            aria-pressed={showPassword}
          >
            {showPassword ? "숨기기" : "보기"}
          </button>
        </div>
        {signup && (
          <span className="sr-only" id="signup-password-help">
            비밀번호는 8자 이상 72자 이하로 입력해 주세요.
          </span>
        )}
        {error && <Notice error>{error}</Notice>}
        <Button type="submit" disabled={pending}>
          {pending
            ? `${signup ? "가입 신청" : "로그인"} 중…`
            : signup
              ? "가입 신청"
              : "로그인"}
        </Button>
      </form>
      {pending && (
        <BugiLoading
          layout="inline"
          variant="journey"
          title={signup ? "가입 요청을 처리하고 있어요" : "로그인하고 있어요"}
          description="연결이 완료되면 다음 화면으로 안내할게요."
        />
      )}
      <ButtonLink href={signup ? ROUTES.LOGIN : ROUTES.SIGNUP}>
        {signup ? "로그인으로" : "회원가입"}
      </ButtonLink>
      <Link
        className="entry-preview-link"
        href={
          signup
            ? `${ROUTES.VERIFY_EMAIL}?preview=1`
            : `${ROUTES.PROFILE}?preview=1`
        }
      >
        {signup ? "가입 흐름 미리보기" : "프로토타입 화면 둘러보기"}
      </Link>
    </EntryShell>
  );
}
