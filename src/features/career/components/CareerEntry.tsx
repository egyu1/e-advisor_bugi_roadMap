"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { EntryShell } from "@/components/layout/EntryShell";
import { Button, ButtonLink } from "@/components/ui";
import { ROUTES } from "@/constants/routes";
import {
  updatePrototype,
  usePrototype,
} from "@/features/roadmap/model/prototype-store";

import {
  TRACK_OPTIONS,
  jobsResponse,
  interestExample,
  recommendTrack,
} from "@/features/roadmap/model/mock-data";

export function TrackEntry() {
  const interest = useSearchParams().get("interest");
  const [custom, setCustom] = useState<ReturnType<typeof recommendTrack>>(null);
  const [error, setError] = useState("");
  const track =
    custom ?? TRACK_OPTIONS.find((option) => option.id === interest);
  if (track) {
    const showSenior = !custom && track.id === "data";
    return (
      <EntryShell
        section="트랙 추천"
        eyebrow={
          custom ? "직접 입력한 관심사로 추천했어요" : "관심사로 찾은 추천 트랙"
        }
        title={track.name}
        description={
          <>
            <strong className="entry-interest-quote">“{track.interest}”</strong>
            {track.description}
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
        onSubmit={(event) => {
          event.preventDefault();
          const value = String(
            new FormData(event.currentTarget).get("interest"),
          ).trim();
          const result = recommendTrack(value);
          setError(
            result
              ? ""
              : value
                ? "관련 트랙을 찾지 못했어요. 관심 분야를 더 구체적으로 적어 주세요."
                : "관심사를 입력해 주세요.",
          );
          setCustom(result);
        }}
      >
        <label htmlFor="custom-interest">
          기타 · 하고 싶은 일을 직접 적어 주세요
        </label>
        <input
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
      <ButtonLink href={ROUTES.PROFILE}>학년 다시 선택</ButtonLink>
    </EntryShell>
  );
}

export function JobEntry() {
  const router = useRouter();
  const { settings } = usePrototype();
  const [query, setQuery] = useState("");
  const [choice, setChoice] = useState<string | null>(null);
  const keyword = query.trim().toLowerCase().replace(/\s/g, "");
  const jobs = jobsResponse.items.filter((job) =>
    [job.name, job.description, ...job.skills].some((value) =>
      value.toLowerCase().replace(/\s/g, "").includes(keyword),
    ),
  );
  const selected =
    jobs.find((job) => job.name === (choice ?? settings.job)) ?? jobs[0];
  function chooseJob() {
    if (!selected) return;
    updatePrototype((current) => ({
      ...current,
      settings: { ...current.settings, job: selected.name },
    }));
    router.push(ROUTES.CAREER_SETUP);
  }
  return (
    <EntryShell
      section="직무 탐색"
      eyebrow="2학년　/　직무 탐색"
      title="어떤 일을 해 보고 싶나요?"
      description="직무 이름이 낯설다면 하는 일을 보고 골라 보세요."
    >
      <input
        className="entry-explore-input"
        type="search"
        maxLength={100}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        aria-label="직무나 관심 키워드 검색"
        placeholder="직무나 관심 키워드 검색   예) 게임, 데이터, 서버"
      />
      <div
        className="entry-job-list"
        role="radiogroup"
        aria-label="직무별 주요 업무"
      >
        {jobs.map((job) => (
          <label key={job.id}>
            <input
              type="radio"
              className="sr-only"
              name="job"
              checked={job.id === selected.id}
              onChange={() => setChoice(job.name)}
            />
            <strong>
              {job.name}
              {job.id === selected.id && <span aria-hidden="true">선택됨</span>}
            </strong>
            {job.description}
          </label>
        ))}
        {!selected && (
          <p role="status">검색 결과가 없어요. 다른 키워드로 검색해 주세요.</p>
        )}
      </div>
      <Button disabled={!selected} onClick={chooseJob}>
        {selected ? `${selected.name}로 계획 세우기` : "직무를 선택해 주세요"}
      </Button>
      <div className="entry-job-links">
        <ButtonLink href={ROUTES.SENIOR_ROADMAPS}>
          선배의 계획 먼저 보기
        </ButtonLink>
        <ButtonLink href={ROUTES.PROFILE}>학년 다시 선택</ButtonLink>
      </div>
    </EntryShell>
  );
}
