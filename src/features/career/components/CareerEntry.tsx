"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { EntryShell } from "@/components/layout/EntryShell";
import { Button, ButtonLink } from "@/components/ui";
import { ROUTES } from "@/constants/routes";
import { updatePrototype, usePrototype } from "@/features/roadmap/model/prototype-store";

import { TRACK_OPTIONS, jobsResponse, majorLabel } from "@/features/roadmap/model/mock-data";

export function TrackEntry() {
  const interest = useSearchParams().get("interest");
  const [customOpen, setCustomOpen] = useState(false);
  const [customInterest, setCustomInterest] = useState("");
  const track = TRACK_OPTIONS.find((option) => option.id === interest);
  if (track) {
    const hasJobs = "hasRelatedJobs" in track && track.hasRelatedJobs;
    return (
      <EntryShell
        section="트랙 살펴보기"
        title={`${track.name}을 살펴보세요`}
        description={track.description}
      >
        <ButtonLink
          variant="primary"
          href={hasJobs ? ROUTES.CAREER_JOBS : ROUTES.SENIOR_ROADMAPS}
        >
          {hasJobs ? "관련 직무 보기" : "선배 로드맵 보기"}
        </ButtonLink>
        <ButtonLink href={ROUTES.CAREER_TRACKS}>관심 분야 바꾸기</ButtonLink>
        <p className="entry-preview-note">
          선택한 관심 분야에 연결된 트랙 안내입니다.
        </p>
      </EntryShell>
    );
  }
  return (
    <EntryShell
      section="트랙 탐색"
      title="어떤 일이 재밌나요?"
      description={`${TRACK_OPTIONS.length}개 트랙 중 관심 있는 분야를 고르거나 직접 적어 주세요.`}
    >
      {TRACK_OPTIONS.map((option) => (
        <ButtonLink
          key={option.id}
          className="entry-track-choice"
          href={`${ROUTES.CAREER_TRACKS}?interest=${option.id}`}
        >
          <span>{option.interest}</span>
          <span className="entry-track-name">{option.name}</span>
        </ButtonLink>
      ))}
      <Button
        variant="secondary"
        aria-expanded={customOpen}
        aria-controls="custom-interest-panel"
        onClick={() => setCustomOpen((open) => !open)}
      >
        직접 입력하기
      </Button>
      <div id="custom-interest-panel" hidden={!customOpen}>
        <div className="entry-custom-interest">
          <label htmlFor="custom-interest">어떤 일을 해 보고 싶나요?</label>
          <textarea
            id="custom-interest"
            className="advisor-input"
            rows={4}
            maxLength={500}
            value={customInterest}
            onChange={(event) => setCustomInterest(event.target.value)}
            placeholder="예: 사람들이 편하게 사용할 수 있는 앱을 만들고 싶어요."
            aria-describedby="custom-interest-help custom-interest-count"
          />
          <span id="custom-interest-count" className="entry-interest-count">
            {customInterest.length} / 500자
          </span>
          <p id="custom-interest-help" className="entry-preview-note">
            입력한 내용을 바탕으로 트랙을 추천하는 기능은 준비 중이에요.
          </p>
        </div>
      </div>
      <ButtonLink href={ROUTES.PROFILE}>학년 다시 선택</ButtonLink>
    </EntryShell>
  );
}

export function JobEntry() {
  const router = useRouter();
  const { settings } = usePrototype();
  function chooseJob(job: string) {
    updatePrototype((current) => ({
      ...current,
      settings: { ...current.settings, job },
    }));
    router.push(ROUTES.CAREER_SETUP);
  }
  return (
    <EntryShell
      section="직무 탐색"
      title="어떤 직무가 궁금해요?"
      description={`${majorLabel(settings.major)}　/　직무 검색 예시`}
    >
      {jobsResponse.items.map((job) => (
        <Button key={job.id} onClick={() => chooseJob(job.name)}>
          {job.name}　·　{job.skills.join(" · ")}
        </Button>
      ))}
      <ButtonLink href={ROUTES.SENIOR_ROADMAPS}>
        선배의 계획 먼저 보기
      </ButtonLink>
      <ButtonLink href={ROUTES.PROFILE}>학년 다시 선택</ButtonLink>
    </EntryShell>
  );
}
