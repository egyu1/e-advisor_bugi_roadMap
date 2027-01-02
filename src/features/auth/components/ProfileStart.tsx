"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { EntryShell } from "@/components/layout/EntryShell";
import { Button, ButtonLink, Notice } from "@/components/ui";
import { ROUTES } from "@/constants/routes";
import {
  reloadRoadmap,
  useRoadmapStore,
} from "@/features/roadmap/model/prototype-store";

export function ProfileStart({ configured }: { configured: boolean }) {
  const router = useRouter();
  const { status, me, majors, data } = useRoadmapStore();
  const profile = me?.profile;
  const major = majors.find((m) => m.id === profile?.majorId)?.name ?? profile?.majorId;
  const summary =
    status === "loading"
      ? "내 정보를 불러오는 중…"
      : status === "unauth"
        ? "로그인 정보가 없어요. 다시 로그인해 주세요."
        : profile
          ? [
              major,
              `${profile.admissionYear}학번`,
              status === "ready" ? `학기당 ${data.settings.creditLimit}학점` : "로드맵 없음",
            ].join("　·　")
          : "아직 학업 정보를 입력하지 않았어요.";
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
      void reloadRoadmap();
      router.push(ROUTES.HOME);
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
      title="어디서 시작할까요?"
      description={summary}
    >
      <ButtonLink variant="primary" href={ROUTES.CAREER_TRACKS}>
        1학년　관심 분야로 트랙 찾기
      </ButtonLink>
      <ButtonLink href={ROUTES.CAREER_JOBS}>
        2학년　내게 맞는 직무 찾기
      </ButtonLink>
      {status === "ready" ? (
        <ButtonLink href={ROUTES.ROADMAP}>기존 로드맵 열기</ButtonLink>
      ) : (
        <ButtonLink href={ROUTES.CAREER_SETUP}>학업 정보 입력·로드맵 만들기</ButtonLink>
      )}
      <Button variant="secondary" onClick={logout} disabled={pending}>
        {pending ? "로그아웃 중…" : "로그아웃"}
      </Button>
      {error && <Notice error>{error}</Notice>}
      <p className="entry-preview-note">
        전공·입학년도·학점 상한은 진로와 학업 조건 화면에서 바꿀 수 있어요.
      </p>
    </EntryShell>
  );
}
