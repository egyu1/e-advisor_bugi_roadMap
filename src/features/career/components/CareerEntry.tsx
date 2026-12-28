"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { EntryShell } from "@/components/layout/EntryShell";
import { Button, ButtonLink } from "@/components/ui/advisor";
import { ROUTES } from "@/constants/routes";
import { updatePrototype } from "@/features/roadmap/model/prototype-store";

export function TrackEntry() {
  const interest = useSearchParams().get("interest");
  if (interest === "web" || interest === "data") {
    const web = interest === "web";
    return (
      <EntryShell
        section="트랙 추천"
        title={web ? "웹공학트랙을 살펴보세요" : "데이터 분석 분야는 어때요?"}
        description={
          web ? (
            <>
              웹 서비스의 구조와 서버 개발에 관심이 있다면
              <br />
              웹프로그래밍과 데이터베이스부터 살펴보세요.
            </>
          ) : (
            <>
              데이터 처리와 분석을 다루는 트랙의 교육과정을
              <br />
              비교하고 선배들의 계획을 확인해 보세요.
            </>
          )
        }
      >
        <ButtonLink
          variant="primary"
          href={web ? ROUTES.CAREER_JOBS : ROUTES.SENIOR_ROADMAPS}
        >
          {web ? "관련 직무 보기" : "선배 로드맵 보기"}
        </ButtonLink>
        <ButtonLink href={ROUTES.CAREER_TRACKS}>관심 분야 바꾸기</ButtonLink>
        <p className="entry-preview-note">
          Figma의 관심 분야별 추천 예시입니다.
        </p>
      </EntryShell>
    );
  }
  return (
    <EntryShell
      section="트랙 탐색"
      title="어떤 일이 재밌나요?"
      description="관심 분야를 선택하면 관련 트랙을 보여드려요."
    >
      <ButtonLink
        variant="primary"
        href={`${ROUTES.CAREER_TRACKS}?interest=web`}
      >
        웹 서비스와 서버 만들기
      </ButtonLink>
      <ButtonLink href={`${ROUTES.CAREER_TRACKS}?interest=data`}>
        데이터에서 규칙 찾기
      </ButtonLink>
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
