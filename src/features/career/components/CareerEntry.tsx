"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { EntryShell } from "@/components/layout/EntryShell";
import { Input, Button, ButtonLink } from "@/components/ui";
import { ROUTES } from "@/constants/routes";
import { api, toApiError } from "@/lib/client/api";

import {
  TRACK_OPTIONS,
  interestExample,
  recommendTrack,
} from "@/features/roadmap/model/mock-data";

export function TrackEntry() {
  const interest = useSearchParams().get("interest");
  // 직접 입력한 관심사는 AI 추천(POST /api/tracks/recommend), 보기로 고른 관심사는 준비된 설명을 쓴다.
  const [custom, setCustom] = useState<{
    topic: string;
    track: { name: string; reason: string };
  } | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const preset = TRACK_OPTIONS.find((option) => option.id === interest);
  const topic = custom?.topic ?? preset?.interest;
  const track =
    custom?.track ??
    (preset ? recommendTrack({ interest: preset.interest }).recommendations[0] : null);
  if (track) {
    const showSenior = !custom && preset?.showSenior;
    return (
      <EntryShell
        section="트랙 추천"
        eyebrow={
          custom ? "직접 입력한 관심사로 추천했어요" : "관심사로 찾은 추천 트랙"
        }
        title={track.name}
        description={
          <>
            <strong className="entry-interest-quote">“{topic}”</strong>
            {track.reason}
          </>
        }
      >
        <ButtonLink
          variant="primary"
          href={showSenior ? ROUTES.SENIOR_ROADMAPS : ROUTES.CAREER_JOBS}
        >
          {showSenior ? "선배 로드맵 보기" : "관련 직무 보기"}
        </ButtonLink>
        {custom ? (
          <Button variant="secondary" onClick={() => setCustom(null)}>
            관심 분야 바꾸기
          </Button>
        ) : (
          <ButtonLink href={ROUTES.CAREER_TRACKS}>관심 분야 바꾸기</ButtonLink>
        )}
      </EntryShell>
    );
  }
  return (
    <EntryShell
      section="트랙 탐색"
      eyebrow="1학년　/　관심사로 트랙 찾기"
      title="어떤 걸 해 보고 싶나요?"
      description="하나를 고르면 어울리는 트랙과 그 이유를 알려드려요."
    >
      {TRACK_OPTIONS.map((option) => (
        <ButtonLink
          key={option.id}
          className="entry-track-choice"
          href={`${ROUTES.CAREER_TRACKS}?interest=${option.id}`}
        >
          {option.interest}
        </ButtonLink>
      ))}
      <form
        className="entry-custom-interest"
        onSubmit={async (event) => {
          event.preventDefault();
          const value = String(
            new FormData(event.currentTarget).get("interest"),
          ).trim();
          if (!value) {
            setError("관심사를 입력해 주세요.");
            return;
          }
          setPending(true);
          setError("");
          try {
            const result = await api<{
              recommendations: { trackId: string; name: string; reason: string }[];
            }>("/api/tracks/recommend", {
              method: "POST",
              body: { interest: value },
              timeoutMs: 60000,
            });
            const first = result.recommendations[0];
            if (first) setCustom({ topic: value, track: first });
            else setError("관련 트랙을 찾지 못했어요. 관심 분야를 더 구체적으로 적어 주세요.");
          } catch (e) {
            const err = toApiError(e);
            setError(
              err.status === 401 ? "로그인한 뒤에 AI 추천을 받을 수 있어요." : err.message,
            );
          } finally {
            setPending(false);
          }
        }}
      >
        <label htmlFor="custom-interest">
          기타 · 하고 싶은 일을 직접 적어 주세요
        </label>
        <Input
          className="entry-explore-input"
          id="custom-interest"
          name="interest"
          maxLength={500}
          placeholder={`예) ${interestExample}`}
          onChange={() => setError("")}
          aria-invalid={!!error}
        />
        {error && (
          <p role="alert" className="entry-error-note">
            {error}
          </p>
        )}
        <Button type="submit" disabled={pending}>
          {pending ? "AI가 트랙을 고르는 중…" : "입력한 관심사로 트랙 추천받기"}
        </Button>
      </form>
      <ButtonLink href={ROUTES.PROFILE}>학년 다시 선택</ButtonLink>
    </EntryShell>
  );
}
