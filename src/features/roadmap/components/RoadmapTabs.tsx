import Link from "next/link";
import { ROUTES } from "@/constants/routes";

export function RoadmapTabs({
  active,
}: {
  active: "plan" | "progress" | "activities";
}) {
  return (
    <nav className="advisor-tabs" aria-label="로드맵 단계">
      <Link
        className={`advisor-tab ${active === "plan" ? "is-active" : ""}`}
        href={ROUTES.ROADMAP}
        aria-current={active === "plan" ? "page" : undefined}
      >
        학기별 계획
      </Link>
      <Link
        className={`advisor-tab ${active === "progress" ? "is-active" : ""}`}
        href={ROUTES.ROADMAP_PROGRESS}
        aria-current={active === "progress" ? "page" : undefined}
      >
        이수 현황
      </Link>
      <Link
        className={`advisor-tab ${active === "activities" ? "is-active" : ""}`}
        href={ROUTES.ROADMAP_ACTIVITIES}
        aria-current={active === "activities" ? "page" : undefined}
      >
        비교과 활동
      </Link>
    </nav>
  );
}
