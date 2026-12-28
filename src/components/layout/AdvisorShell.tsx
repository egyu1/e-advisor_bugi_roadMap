import type { ReactNode } from "react";
import { AppHeader } from "./AppHeader";
import { ROUTES } from "@/constants/routes";

export type CampusSeason = "spring" | "summer" | "autumn" | "fall" | "night";

// The Figma artwork is a sprite sheet. Keep the original crops instead of
// substituting other campus or mascot illustrations.
export function Bugi({
  pose = 0,
  small = false,
}: {
  pose?: number;
  small?: boolean;
}) {
  const career = pose >= 16;
  const index = career ? pose - 16 : pose;
  const columns = career ? 3 : 4;
  const column = index % columns;
  const row = Math.floor(index / columns);
  const positions = career
    ? [0.593, 50, 99.407]
    : [0.397, 33.466, 66.534, 99.603];
  return (
    <span
      aria-hidden="true"
      className={`advisor-bugi${small ? " advisor-bugi-small" : ""}`}
    >
      <span className="advisor-bugi-crop">
        <span
          className={career ? "advisor-bugi-career" : undefined}
          style={{
            backgroundPosition: `${positions[column]}% ${positions[row]}%`,
          }}
        />
      </span>
    </span>
  );
}

export function CampusArt({
  season = "spring",
  pose = 0,
}: {
  season?: CampusSeason;
  pose?: number;
}) {
  return (
    <div
      className={`advisor-campus advisor-campus-${season}`}
      aria-hidden="true"
    >
      <div className="advisor-campus-scene" />
      <div className="advisor-campus-fade" />
      <Bugi pose={pose} />
    </div>
  );
}

export function AdvisorShell({
  title,
  description,
  children,
  actions,
  season = "spring",
  pose = 0,
  activeHref = ROUTES.ROADMAP,
  studentSummary,
}: {
  title: string;
  description: string;
  children: ReactNode;
  actions?: ReactNode;
  season?: CampusSeason;
  pose?: number;
  activeHref?: string;
  studentSummary?: string;
}) {
  return (
    <div className="advisor-root">
      <a className="advisor-skip" href="#advisor-main">
        본문으로 이동
      </a>
      <div className="advisor-shell">
        <AppHeader
          variant="advisor"
          activeHref={activeHref}
          studentSummary={studentSummary}
        />
        <main id="advisor-main">
          <header className="advisor-page-heading">
            <CampusArt season={season} pose={pose} />
            <div className="advisor-page-titles">
              <h1>{title}</h1>
              <p>{description}</p>
            </div>
            {actions && (
              <div className="advisor-heading-actions">{actions}</div>
            )}
          </header>
          <div className="advisor-page-content">{children}</div>
        </main>
        <footer className="advisor-preview-note">
          프로토타입 미리보기 · 예시 데이터 · 변경 사항은 이 브라우저에
          저장됩니다.
        </footer>
      </div>
    </div>
  );
}
