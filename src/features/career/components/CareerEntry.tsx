"use client";

import {
  FinishOnboarding,
  useEntryHref,
} from "@/features/auth/components/Onboarding";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { EntryShell } from "@/components/layout/EntryShell";
import { Input, Button, ButtonLink } from "@/components/ui";
import { ROUTES } from "@/constants/routes";

import { TRACK_OPTIONS, interestExample } from "@/mocks/track.mock";
import { recommendTrack } from "@/features/career/model/track-recommendations";

export function TrackEntry() {
  const href = useEntryHref();
  const interest = useSearchParams().get("interest");
  const [custom, setCustom] = useState<string | null>(null);
  const [error, setError] = useState("");
  const preset = TRACK_OPTIONS.find((option) => option.id === interest);
  const topic = custom ?? preset?.interest;
  const track = topic
    ? recommendTrack({ interest: topic }).recommendations[0]
    : null;
  if (track) {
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
        <FinishOnboarding choice={{ grade: 1, name: track.name }}>
          이 트랙으로 내 로드맵 열기
        </FinishOnboarding>
        {custom ? (
          <Button variant="secondary" onClick={() => setCustom(null)}>
            관심 분야 바꾸기
          </Button>
        ) : (
          <ButtonLink href={href(ROUTES.CAREER_TRACKS)}>
            관심 분야 바꾸기
          </ButtonLink>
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
          href={href(`${ROUTES.CAREER_TRACKS}?interest=${option.id}`)}
        >
          {option.interest}
        </ButtonLink>
      ))}
      <form
        className="entry-custom-interest"
        onSubmit={(event) => {
          event.preventDefault();
          const value = String(
            new FormData(event.currentTarget).get("interest"),
          ).trim();
          const result = recommendTrack({ interest: value }).recommendations[0];
          setError(
            result
              ? ""
              : value
                ? "관련 트랙을 찾지 못했어요. 관심 분야를 더 구체적으로 적어 주세요."
                : "관심사를 입력해 주세요.",
          );
          setCustom(result ? value : null);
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
        <Button type="submit">입력한 관심사로 트랙 추천받기</Button>
      </form>
      <ButtonLink href={href(ROUTES.PROFILE)}>학년 다시 선택</ButtonLink>
    </EntryShell>
  );
}
