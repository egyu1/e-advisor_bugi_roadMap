"use client";

// 포트폴리오 화면을 감싼다. 활동을 불러오는 중·로그인 필요·오류를 안내한다.
import type { ReactNode } from "react";
import { EntryLoading, EntryShell } from "@/components/layout/EntryShell";
import { Button, ButtonLink } from "@/components/ui";
import { ROUTES } from "@/constants/routes";
import { reloadActivities, usePortfolioStore } from "../model/portfolio-store";

export function PortfolioGate({ children }: { children: ReactNode }) {
  const { status, error } = usePortfolioStore();
  if (status === "ready") return <>{children}</>;
  if (status === "loading") return <EntryLoading title="포트폴리오를 불러오는 중입니다…" />;
  if (status === "unauth")
    return (
      <EntryShell
        section="로그인 필요"
        title="로그인이 필요해요"
        description="포트폴리오는 로그인한 뒤에 볼 수 있어요."
        illustration="empty"
      >
        <ButtonLink variant="primary" href={ROUTES.LOGIN}>
          로그인
        </ButtonLink>
        <ButtonLink href={ROUTES.SIGNUP}>회원가입</ButtonLink>
      </EntryShell>
    );
  return (
    <EntryShell
      section="오류"
      title="포트폴리오를 불러오지 못했어요"
      description={error || "잠시 후 다시 시도해 주세요."}
      illustration="failure"
    >
      <Button variant="primary" onClick={() => void reloadActivities()}>
        다시 시도
      </Button>
    </EntryShell>
  );
}
