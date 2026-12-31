"use client";

import { useState } from "react";
import { StartHeader } from "@/components/layout/StartHeader";
import { BugiLoading } from "@/components/loading/BugiLoading";
import {
  BUGI_LOADING_VARIANTS,
  type BugiLoadingVariant,
} from "@/components/loading/loading-variants";
import { Button, ButtonLink } from "@/components/ui/advisor";
import { ROUTES } from "@/constants/routes";

export function LoadingPreview({
  initialVariant,
}: {
  initialVariant: BugiLoadingVariant;
}) {
  const [variant, setVariant] = useState(initialVariant);
  const [paused, setPaused] = useState(false);
  return (
    <div className="advisor-root entry-root">
      <StartHeader variant="entry" locationLabel="부기 로딩 미리보기" />
      <main className="bugi-loading-preview">
        <header className="bugi-loading-preview-heading">
          <p className="entry-eyebrow">상황별 로딩 애니메이션</p>
          <h1>부기와 함께 기다려요</h1>
          <p>다섯 가지 상황에서 부기가 어떻게 움직이는지 살펴보세요.</p>
        </header>
        <div
          className="bugi-loading-options"
          role="group"
          aria-label="로딩 상황"
        >
          {(Object.keys(BUGI_LOADING_VARIANTS) as BugiLoadingVariant[]).map(
            (key) => (
              <Button
                key={key}
                variant={key === variant ? "primary" : "secondary"}
                aria-pressed={key === variant}
                onClick={() => setVariant(key)}
              >
                {BUGI_LOADING_VARIANTS[key].label}
              </Button>
            ),
          )}
        </div>
        <BugiLoading key={variant} variant={variant} paused={paused} />
        <div className="bugi-loading-preview-controls">
          <Button
            variant="secondary"
            onClick={() => setPaused((value) => !value)}
            aria-pressed={paused}
          >
            {paused ? "애니메이션 재생" : "애니메이션 일시 정지"}
          </Button>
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
