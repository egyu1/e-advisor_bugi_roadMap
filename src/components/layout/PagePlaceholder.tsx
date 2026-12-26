import Link from "next/link";
import { AppHeader } from "@/components/layout/AppHeader";
import { StartHeader } from "@/components/layout/StartHeader";
import type { AppRoute } from "@/constants/routes";

export interface PlaceholderLinkItem {
  label: string;
  href: AppRoute;
}

interface PagePlaceholderProps {
  /** 헤더 유형: 시작/인증 흐름("start") 또는 로그인 후 본 서비스("app") */
  headerType: "start" | "app";
  /** StartHeader에 표시할 현재 위치 텍스트 */
  locationLabel?: string;
  /** AppHeader에서 활성화할 상단 메뉴 경로 */
  activeNavHref?: AppRoute;
  /** 화면 분류 또는 번호 배지 */
  badge: string;
  /** 페이지 제목 */
  title: string;
  /** 페이지 역할 요약 */
  description: string;
  /** 추후 구현할 주요 섹션 목록 */
  sections: string[];
  /** 연결되는 다음/관련 페이지 링크 */
  relatedLinks?: PlaceholderLinkItem[];
}

/**
 * 각 라우트의 초기 뼈대(Placeholder)를 일관되게 표시하는 공용 컴포넌트
 * 추후 실제 도메인 UI 구현 시 각 page.tsx에서 feature 컴포넌트로 교체합니다.
 */
export function PagePlaceholder({
  headerType,
  locationLabel,
  activeNavHref,
  badge,
  title,
  description,
  sections,
  relatedLinks = [],
}: PagePlaceholderProps) {
  return (
    <div className="flex min-h-screen flex-col bg-neutral-50 text-neutral-900">
      {headerType === "start" ? (
        <StartHeader locationLabel={locationLabel} />
      ) : (
        <AppHeader activeHref={activeNavHref} />
      )}

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-6 py-10">
        <section className="flex flex-col gap-2 border-b border-neutral-200 pb-6">
          <span className="w-fit rounded-md border border-neutral-300 bg-white px-2.5 py-1 text-xs font-semibold text-neutral-600">
            {badge}
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl">
            {title}
          </h1>
          <p className="text-sm text-neutral-600">{description}</p>
        </section>

        <section
          aria-label="구현 예정 섹션 영역"
          className="grid grid-cols-1 gap-4 md:grid-cols-2"
        >
          {sections.map((sectionName) => (
            <div
              key={sectionName}
              className="flex min-h-36 flex-col justify-between rounded-xl border border-dashed border-neutral-300 bg-white p-5"
            >
              <span className="text-sm font-semibold text-neutral-800">
                {sectionName}
              </span>
              <span className="text-xs text-neutral-400">Placeholder 영역</span>
            </div>
          ))}
        </section>

        {relatedLinks.length > 0 && (
          <section
            aria-label="연결 페이지 이동"
            className="flex flex-col gap-3 rounded-xl border border-neutral-200 bg-white p-5"
          >
            <h2 className="text-sm font-semibold text-neutral-700">
              연결된 다음 화면
            </h2>
            <div className="flex flex-wrap gap-2">
              {relatedLinks.map((link) => (
                <Link
                  key={`${link.href}-${link.label}`}
                  href={link.href}
                  className="rounded-lg border border-neutral-300 px-3.5 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-100"
                >
                  {link.label} →
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
