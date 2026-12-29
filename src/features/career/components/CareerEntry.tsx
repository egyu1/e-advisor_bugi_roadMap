"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { EntryShell } from "@/components/layout/EntryShell";
import { Button, ButtonLink } from "@/components/ui/advisor";
import { ROUTES } from "@/constants/routes";
import { updatePrototype } from "@/features/roadmap/model/prototype-store";

// Track names follow Hansung University's Computer Engineering track list.
// These are static introductions; free-text recommendations will use an API later.
const TRACK_OPTIONS = [
  {
    id: "web",
    name: "웹공학트랙",
    interest: "웹 서비스와 서버 만들기",
    description:
      "웹사이트와 웹 서비스의 구조, 서버 개발에 관심이 있나요?\n웹프로그래밍과 데이터베이스를 다루는 웹공학트랙을 살펴보세요.",
  },
  {
    id: "data",
    name: "빅데이터트랙",
    interest: "데이터에서 규칙 찾기",
    description:
      "데이터를 분석하고 의미 있는 패턴을 찾는 일이 궁금한가요?\n데이터 처리와 분석을 다루는 빅데이터트랙을 살펴보세요.",
  },
  {
    id: "mobile",
    name: "모바일소프트웨어트랙",
    interest: "스마트폰 앱과 소프트웨어 만들기",
    description:
      "일상에서 사용하는 앱을 직접 만들어 보고 싶나요?\n모바일 환경의 앱과 소프트웨어 개발을 다루는 모바일소프트웨어트랙을 살펴보세요.",
  },
  {
    id: "vr",
    name: "디지털콘텐츠·가상현실트랙",
    interest: "게임과 가상현실 콘텐츠 만들기",
    description:
      "게임이나 가상현실 속 새로운 경험을 만들어 보고 싶나요?\n컴퓨터 그래픽과 디지털 콘텐츠를 다루는 디지털콘텐츠·가상현실트랙을 살펴보세요.",
  },
] as const;

export function TrackEntry() {
  const interest = useSearchParams().get("interest");
  const [customOpen, setCustomOpen] = useState(false);
  const [customInterest, setCustomInterest] = useState("");
  const track = TRACK_OPTIONS.find((option) => option.id === interest);
  if (track) {
    const web = track.id === "web";
    return (
      <EntryShell
        section="트랙 살펴보기"
        title={`${track.name}을 살펴보세요`}
        description={track.description}
      >
        <ButtonLink
          variant="primary"
          href={web ? ROUTES.CAREER_JOBS : ROUTES.SENIOR_ROADMAPS}
        >
          {web ? "관련 직무 보기" : "선배 로드맵 보기"}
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
      description="컴퓨터공학부 4개 트랙 중 관심 있는 분야를 고르거나 직접 적어 주세요."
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
  function chooseJob() {
    updatePrototype((current) => ({
      ...current,
      settings: { ...current.settings, job: "백엔드 개발자" },
    }));
    router.push(ROUTES.CAREER_SETUP);
  }
  return (
    <EntryShell
      section="직무 탐색"
      title="어떤 직무가 궁금해요?"
      description="컴퓨터공학부　/　직무 검색 예시"
    >
      <Button onClick={chooseJob}>백엔드 개발자　·　API와 데이터베이스</Button>
      <ButtonLink href={ROUTES.SENIOR_ROADMAPS}>
        선배의 계획 먼저 보기
      </ButtonLink>
      <ButtonLink href={ROUTES.PROFILE}>학년 다시 선택</ButtonLink>
    </EntryShell>
  );
}
