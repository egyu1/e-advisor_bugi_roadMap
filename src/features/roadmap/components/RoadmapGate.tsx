"use client";

// 내 로드맵이 필요한 화면을 감싼다. 불러오는 중·로그인 필요·학업 정보 없음·로드맵 없음·오류를 안내하고,
// 로드맵을 불러온 뒤에만 children 을 보여 준다.
import type { ReactNode } from "react";
import { EntryLoading, EntryShell } from "@/components/layout/EntryShell";
import { Button, ButtonLink } from "@/components/ui";
import { ROUTES } from "@/constants/routes";
import { reloadRoadmap, useRoadmapStore } from "../model/prototype-store";

export function RoadmapGate({
  children,
  allowEmpty = false,
}: {
  children: ReactNode;
  /** 학업 정보·로드맵이 없어도 보여 줄 화면(진로·학업 조건, 선배 로드맵) */
  allowEmpty?: boolean;
}) {
  const { status, error } = useRoadmapStore();
  if (status === "loading") return <EntryLoading title="내 계획을 불러오는 중입니다…" />;
  if (status === "ready" || (allowEmpty && (status === "noroadmap" || status === "noprofile")))
    return <>{children}</>;
  if (status === "unauth")
    return (
      <EntryShell
        section="로그인 필요"
        title="로그인이 필요해요"
        description="내 계획은 로그인한 뒤에 볼 수 있어요."
        illustration="empty"
      >
        <ButtonLink variant="primary" href={ROUTES.LOGIN}>
          로그인
        </ButtonLink>
        <ButtonLink href={ROUTES.SIGNUP}>회원가입</ButtonLink>
      </EntryShell>
    );
  if (status === "noprofile" || status === "noroadmap")
    return (
      <EntryShell
        section="내 로드맵"
        title={status === "noprofile" ? "학업 정보를 먼저 입력해 주세요" : "아직 만든 로드맵이 없어요"}
        description={
          status === "noprofile"
            ? "전공·입학년도와 목표 직무를 정하면 학기별 계획을 시작할 수 있어요."
            : "목표 직무와 학업 조건을 정하면 학기별 계획을 시작할 수 있어요."
        }
        illustration="empty"
      >
        <ButtonLink variant="primary" href={ROUTES.CAREER_SETUP}>
          로드맵 만들기
        </ButtonLink>
        <ButtonLink href={ROUTES.SENIOR_ROADMAPS}>선배 로드맵 둘러보기</ButtonLink>
      </EntryShell>
    );
  return (
    <EntryShell
      section="오류"
      title="계획을 불러오지 못했어요"
      description={error || "잠시 후 다시 시도해 주세요."}
      illustration="failure"
    >
      <Button variant="primary" onClick={() => void reloadRoadmap()}>
        다시 시도
      </Button>
    </EntryShell>
  );
}
