import { INITIAL_STATE, nextTerm, termLabel } from "@/features/roadmap/model/prototype-data";
import { majorLabel } from "@/features/roadmap/model/mock-data";
import type { ReactNode } from "react";
import { StartHeader } from "./StartHeader";
import { Bugi } from "./AdvisorShell";
import { BugiLoading } from "@/components/loading/BugiLoading";
import type { BugiLoadingVariant } from "@/components/loading/loading-variants";

/** Shared layout from Figma's `부기로드맵 V2 · 가입부터 졸업까지`. */
export function EntryShell({
  section,
  title,
  description,
  children,
  home = false,
  compact = false,
  illustration = "campus",
}: {
  section: string;
  title: ReactNode;
  description: ReactNode;
  children: ReactNode;
  home?: boolean;
  compact?: boolean;
  illustration?: "campus" | "courses" | "failure" | "empty";
}) {
  const mainId = `entry-main-${section.replace(/\s+/g, "-")}`;
  const statusArt = illustration === "failure" || illustration === "empty";
  return (
    <div className="advisor-root entry-root">
      <a className="advisor-skip" href={`#${mainId}`}>
        본문으로 이동
      </a>
      <StartHeader variant="entry" locationLabel={section} />
      <main id={mainId} className="entry-main">
        <figure
          className={`entry-art entry-art-${illustration}`}
          aria-label={
            illustration === "failure"
              ? "넘어져 잠시 쉬고 있는 상상부기 · 실패 안내"
              : illustration === "empty"
                ? "빈 상자를 들고 있는 상상부기 · 검색 결과 없음"
                : illustration === "campus"
                  ? "캠퍼스에서 지도를 든 상상부기"
                  : "강의계획서와 책을 살펴보는 상상부기"
          }
        >
          {statusArt ? (
            <>
              <div className="entry-status-mascot">
                <Bugi pose={illustration === "failure" ? 11 : 12} />
              </div>
              <figcaption>
                {illustration === "failure"
                  ? "잠시 쉬고, 다시 도전해요"
                  : "다른 조건으로 찾아볼까요?"}
              </figcaption>
            </>
          ) : illustration === "campus" ? (
            <>
              <div className="entry-art-image" aria-hidden="true" />
              <figcaption>한 걸음씩, 부기와 함께</figcaption>
            </>
          ) : (
            <>
              <div className="entry-art-image" aria-hidden="true" />
              <figcaption>
                <strong>
                  강의계획서에서 찾는
                  <br />
                  나만의 수강 계획
                </strong>
                <p>{majorLabel(INITIAL_STATE.settings.major)}　/　{INITIAL_STATE.settings.job}</p>
                <p>{termLabel(nextTerm(INITIAL_STATE.settings.startTerm))}</p>
              </figcaption>
            </>
          )}
        </figure>
        <section
          className={`entry-content${home ? " entry-content-home" : ""}${compact ? " entry-content-compact" : ""}`}
        >
          <p className="entry-eyebrow">{section}</p>
          <span className="entry-heading-marker" aria-hidden="true" />
          <h1>{title}</h1>
          <div className="entry-description">{description}</div>
          <div className="entry-actions">{children}</div>
        </section>
      </main>
    </div>
  );
}

export function EntryLoading({
  variant = "journey",
  title,
}: {
  variant?: BugiLoadingVariant;
  title?: string;
}) {
  return (
    <div className="advisor-root entry-root">
      <BugiLoading variant={variant} title={title} layout="page" />
    </div>
  );
}
