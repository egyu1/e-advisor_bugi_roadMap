"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { EntryLoading, EntryShell } from "@/components/layout/EntryShell";
import { Button, ButtonLink, Notice } from "@/components/ui";
import { ROUTES } from "@/constants/routes";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  savePrototype,
  selectPrototype,
} from "@/features/roadmap/model/prototype-store";
import { INITIAL_STATE } from "@/features/roadmap/model/prototype-data";

type Choice = { grade: 1 | 2; name: string } | { grade: null };
const previewKey = "bugi-onboarding-preview-v1";

function isChoice(value: unknown): value is Choice {
  if (!value || typeof value !== "object" || !("grade" in value)) return false;
  return (
    value.grade === null ||
    ((value.grade === 1 || value.grade === 2) &&
      "name" in value &&
      typeof value.name === "string" &&
      value.name.length > 0)
  );
}

function usePreview() {
  const params = useSearchParams();
  return (
    params.get("preview") === "1" ||
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}

export function useEntryHref() {
  const preview = usePreview();
  return (path: string) =>
    preview ? path + (path.includes("?") ? "&" : "?") + "preview=1" : path;
}

function applyChoice(choice: Choice) {
  if (choice.grade === null) return true;
  return savePrototype((current) => ({
    ...current,
    title:
      current.title === INITIAL_STATE.title ||
      current.title ===
        `나의 ${current.settings.job || current.settings.track} 로드맵`
        ? `나의 ${choice.name} 로드맵`
        : current.title,
    settings: {
      ...current.settings,
      grade: choice.grade,
      track: choice.grade === 1 ? choice.name : undefined,
      job: choice.grade === 2 ? choice.name : "",
    },
  }));
}

export function OnboardingGate({ children }: { children: ReactNode }) {
  const router = useRouter();
  const preview = usePreview();
  const [status, setStatus] = useState("loading");

  useEffect(() => {
    let active = true;
    async function check() {
      let choice: unknown;
      let userId: string | undefined;
      if (preview) {
        choice = JSON.parse(localStorage.getItem(previewKey) ?? "null");
      } else {
        const { data, error } =
          await createSupabaseBrowserClient().auth.getUser();
        if (error) throw error;
        userId = data.user.id;
        choice = data.user.user_metadata.roadmap_onboarding;
      }
      if (!active) return;
      const hasPlan = selectPrototype(userId);
      if (isChoice(choice)) {
        if (!hasPlan && !applyChoice(choice)) throw new Error("storage");
        router.replace(ROUTES.ROADMAP);
      } else {
        setStatus("ready");
      }
    }
    check().catch(() => {
      if (active) setStatus("error");
    });
    return () => {
      active = false;
      // Next.js가 숨긴 화면을 복원할 때 완료 여부부터 다시 확인한다.
      setStatus("loading");
    };
  }, [preview, router]);

  if (status === "error") {
    return (
      <EntryShell
        section="시작하기"
        title="시작 정보를 불러오지 못했어요"
        description="로그인 상태와 브라우저 저장 공간을 확인해 주세요."
      >
        <Button onClick={() => window.location.reload()}>다시 시도</Button>
        <ButtonLink href={ROUTES.LOGIN}>로그인으로</ButtonLink>
      </EntryShell>
    );
  }
  return status === "ready" ? children : <EntryLoading />;
}

export function FinishOnboarding({
  choice,
  children,
}: {
  choice: Choice;
  children: ReactNode;
}) {
  const router = useRouter();
  const preview = usePreview();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function finish() {
    setPending(true);
    setFailed(false);
    try {
      if (!applyChoice(choice)) throw new Error("storage");
      if (preview) {
        localStorage.setItem(previewKey, JSON.stringify(choice));
      } else {
        const { error } = await createSupabaseBrowserClient().auth.updateUser({
          data: { roadmap_onboarding: choice },
        });
        if (error) throw error;
      }
      router.replace(ROUTES.ROADMAP);
    } catch {
      setFailed(true);
      setPending(false);
    }
  }

  return (
    <>
      <Button
        variant={choice.grade ? "primary" : "secondary"}
        loading={pending}
        onClick={finish}
      >
        {children}
      </Button>
      {failed && (
        <Notice error>선택을 저장하지 못했어요. 다시 시도해 주세요.</Notice>
      )}
    </>
  );
}
