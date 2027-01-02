"use client";

import { FinishOnboarding, useEntryHref } from "./Onboarding";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { EntryShell } from "@/components/layout/EntryShell";
import { Button, ButtonLink, Notice } from "@/components/ui";
import { ROUTES } from "@/constants/routes";
import { majorLabel } from "@/features/roadmap/model/mock-data";
import {
  selectPrototype,
  usePrototype,
} from "@/features/roadmap/model/prototype-store";

export function ProfileStart({
  configured,
  info,
}: {
  configured: boolean;
  info: boolean;
}) {
  const href = useEntryHref();
  const router = useRouter();
  const { settings } = usePrototype();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function logout() {
    if (!configured) {
      router.push(ROUTES.HOME);
      return;
    }
    setPending(true);
    try {
      const response = await fetch("/api/logout", {
        method: "POST",
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) throw new Error("logout failed");
      selectPrototype();
      router.replace(ROUTES.HOME);
      router.refresh();
    } catch {
      setError("로그아웃하지 못했습니다. 잠시 후 다시 시도해 주세요.");
    } finally {
      setPending(false);
    }
  }
  return (
    <EntryShell
      section="내 정보"
      title={info ? "내 정보" : "현재 학년을 선택해 주세요"}
      description={`${majorLabel(settings.major)}　·　${settings.admissionYear}학번　·　학기당 ${settings.creditLimit}학점`}
    >
      {info ? (
        <ButtonLink href={ROUTES.ROADMAP}>내 로드맵으로</ButtonLink>
      ) : (
        <>
          <ButtonLink variant="primary" href={href(ROUTES.CAREER_TRACKS)}>
            1학년　관심 분야로 트랙 찾기
          </ButtonLink>
          <ButtonLink href={href(ROUTES.CAREER_JOBS)}>
            2학년　내게 맞는 직무 찾기
          </ButtonLink>
          <FinishOnboarding choice={{ grade: null }}>
            기존 로드맵 열기
          </FinishOnboarding>
        </>
      )}
      <Button variant="secondary" onClick={logout} disabled={pending}>
        {pending ? "로그아웃 중…" : "로그아웃"}
      </Button>
      {error && <Notice error>{error}</Notice>}
      <p className="entry-preview-note">
        학업 정보는 프로토타입 예시입니다. 진로와 학업 조건 화면에서 변경할 수
        있어요.
      </p>
    </EntryShell>
  );
}
