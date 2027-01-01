"use client";

import { useState } from "react";
import { StartHeader } from "@/components/layout/StartHeader";
import { BugiLoading } from "@/components/loading/BugiLoading";
import {
  RESULT_REVEAL_MIN_MS,
  RESULT_REVEALS,
  type ResultRevealKind,
} from "@/components/loading/result-reveal-config";
import { Button, ButtonLink } from "@/components/ui";
import { ROUTES } from "@/constants/routes";

export function LoadingPreview({
  initialResult,
}: {
  initialResult: ResultRevealKind;
}) {
  const [result, setResult] = useState(initialResult);
  const [paused, setPaused] = useState(false);
  const stage = RESULT_REVEALS[result];
  return (
    <div className="advisor-root entry-root">
      <StartHeader variant="entry" locationLabel="부기 로딩 미리보기" />
      <main className="bugi-loading-preview">
        <header className="bugi-loading-preview-heading">
          <p className="entry-eyebrow">결과 화면 로딩 애니메이션</p>
          <h1>부기와 함께 기다려요</h1>
          <p>
            진로 로드맵과 최종 포트폴리오를 열 때 최소{" "}
            {RESULT_REVEAL_MIN_MS / 1000}초 동안 부기를 만나요.
          </p>
        </header>
        <div
          className="bugi-loading-options"
          role="group"
          aria-label="결과 화면"
        >
          {(Object.keys(RESULT_REVEALS) as ResultRevealKind[]).map((key) => (
            <Button
              key={key}
              variant={key === result ? "primary" : "secondary"}
              aria-pressed={key === result}
              onClick={() => setResult(key)}
            >
              {RESULT_REVEALS[key].label}
            </Button>
          ))}
        </div>
        <BugiLoading
          key={result}
          variant={stage.variant}
          title={stage.title}
          description={stage.description}
          paused={paused}
        />
        <div className="bugi-loading-preview-controls">
          <Button
            variant="secondary"
            onClick={() => setPaused((value) => !value)}
            aria-pressed={paused}
          >
            {paused ? "애니메이션 재생" : "애니메이션 일시 정지"}
          </Button>
          <ButtonLink href={stage.href}>실제 결과 화면 보기</ButtonLink>
          <ButtonLink href={ROUTES.STATUS_PREVIEW}>테스트 목록으로</ButtonLink>
        </div>
        <p className="entry-preview-note">
          애니메이션 미리보기입니다. 실제 검색이나 추천 요청을 실행하지
          않습니다.
        </p>
      </main>
    </div>
  );
}
