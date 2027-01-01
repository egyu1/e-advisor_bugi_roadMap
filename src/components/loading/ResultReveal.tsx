"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { ButtonLink } from "@/components/ui";
import { BugiLoading } from "./BugiLoading";
import { BUGI_LOADING_VARIANTS } from "./loading-variants";
import {
  RESULT_REVEAL_MIN_MS,
  RESULT_REVEALS,
  type ResultRevealKind,
} from "./result-reveal-config";

/** An intentional reveal for the two result pages, independent of route cache speed. */
export function ResultReveal({
  kind,
  children,
}: {
  kind: ResultRevealKind;
  children: ReactNode;
}) {
  const [revealed, setRevealed] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);
  const stage = RESULT_REVEALS[kind];

  useLayoutEffect(() => {
    let cancelled = false;
    let started = false;
    let revealTimer: ReturnType<typeof setTimeout> | undefined;
    function beginReveal() {
      if (cancelled || started) return;
      started = true;
      clearTimeout(imageTimeout);
      revealTimer = setTimeout(() => setRevealed(true), RESULT_REVEAL_MIN_MS);
    }

    // Count visible playback after decoding, but never block the result on a missing image.
    const imageTimeout = setTimeout(beginReveal, 1500);
    const image = new Image();
    image.src = BUGI_LOADING_VARIANTS[stage.variant].image;
    void image.decode().then(beginReveal, beginReveal);

    return () => {
      cancelled = true;
      clearTimeout(imageTimeout);
      clearTimeout(revealTimer);
      // Next's Activity preserves pages. Reset before hiding so returning replays the reveal.
      setRevealed(false);
    };
  }, [stage.variant]);

  useEffect(() => {
    if (!revealed) return;
    const heading = contentRef.current?.querySelector("h1");
    if (heading) {
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
  }, [revealed]);

  return (
    <>
      {!revealed && (
        <main
          className="advisor-root result-reveal-screen"
          aria-label={`${stage.label} 준비`}
          data-result-reveal={kind}
        >
          <BugiLoading
            variant={stage.variant}
            title={stage.title}
            description={stage.description}
          />
          <ButtonLink href={stage.backHref}>{stage.backLabel}</ButtonLink>
        </main>
      )}
      <div
        className="result-reveal-content"
        ref={contentRef}
        hidden={!revealed}
      >
        {children}
      </div>
    </>
  );
}
