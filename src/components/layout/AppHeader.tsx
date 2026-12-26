import { MAIN_NAV_ITEMS } from "@/constants/routes";

interface AppHeaderProps {
  /** 현재 활성화된 경로 (추후 usePathname 등과 연동) */
  activeHref?: string;
  /** 우측 학생 소속/학년 요약 (예: "컴퓨터공학 전공 · 2학년") */
  studentSummary?: string;
}

/**
 * 로그인 이후 주요 화면(내 로드맵 · 선배 로드맵 · 포트폴리오) 공통 상단 헤더 뼈대
 */
export function AppHeader({
  activeHref,
  studentSummary = "전공 · 학년 정보",
}: AppHeaderProps) {
  return (
    <header className="w-full border-b border-neutral-200 bg-white">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <div className="flex items-center gap-6">
          <span className="text-lg font-bold tracking-tight text-neutral-900">
            부기로드맵
          </span>

          <nav aria-label="주 메뉴" className="flex items-center gap-2">
            {MAIN_NAV_ITEMS.map((item) => {
              const isActive = activeHref === item.href;

              return (
                <button
                  key={item.href}
                  type="button"
                  data-route={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={
                    isActive
                      ? "rounded-lg bg-neutral-900 px-3 py-1.5 text-sm font-semibold text-white"
                      : "rounded-lg px-3 py-1.5 text-sm font-medium text-neutral-600"
                  }
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        <span className="text-sm text-neutral-500">{studentSummary}</span>
      </div>
    </header>
  );
}
