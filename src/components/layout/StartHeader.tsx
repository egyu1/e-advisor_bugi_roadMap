import Link from "next/link";
import { ROUTES } from "@/constants/routes";

interface StartHeaderProps {
  /** 헤더 좌측에 표시할 현재 위치 텍스트 (예: "한성대학교 / 시작") */
  locationLabel?: string;
  variant?: "default" | "entry";
}

/**
 * 시작 · 인증 흐름용 상단 헤더 뼈대
 */
export function StartHeader({
  locationLabel = "한성대학교 / 시작",
  variant = "default",
}: StartHeaderProps) {
  if (variant === "entry") {
    return (
      <header className="entry-header">
        <div className="entry-header-inner">
          <div className="entry-header-left">
            <Link href={ROUTES.HOME} className="entry-brand">
              부기로드맵
            </Link>
            <p className="entry-breadcrumb">
              한성대학교 <span aria-hidden="true">/</span> {locationLabel}
            </p>
          </div>
          <Link className="entry-status-link" href={ROUTES.STATUS_PREVIEW}>
            상태 테스트
          </Link>
        </div>
      </header>
    );
  }
  return (
    <header className="w-full border-b border-neutral-200 bg-white">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <div className="flex items-center gap-6">
          <Link
            href={ROUTES.HOME}
            className="text-lg font-bold tracking-tight text-neutral-900"
          >
            부기로드맵
          </Link>
          <span className="text-sm text-neutral-500">{locationLabel}</span>
        </div>

        <Link
          href={ROUTES.STATUS_PREVIEW}
          className="rounded-lg border border-neutral-300 px-4 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-50"
        >
          상태 테스트
        </Link>
      </div>
    </header>
  );
}
