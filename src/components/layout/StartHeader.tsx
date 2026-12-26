import { ROUTES } from "@/constants/routes";

interface StartHeaderProps {
  /** 헤더 좌측에 표시할 현재 위치 텍스트 (예: "한성대학교 / 시작") */
  locationLabel?: string;
}

/**
 * 시작 · 인증 흐름용 상단 헤더 뼈대
 * - 좌측: 서비스명 + 현재 위치
 * - 우측: 상태 테스트 진입 버튼 (추후 ROUTES.STATUS_PREVIEW 연결)
 */
export function StartHeader({
  locationLabel = "한성대학교 / 시작",
}: StartHeaderProps) {
  return (
    <header className="w-full border-b border-neutral-200 bg-white">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <div className="flex items-center gap-6">
          <span className="text-lg font-bold tracking-tight text-neutral-900">
            부기로드맵
          </span>
          <span className="text-sm text-neutral-500">{locationLabel}</span>
        </div>

        <button
          type="button"
          data-route={ROUTES.STATUS_PREVIEW}
          className="rounded-lg border border-neutral-300 px-4 py-2 text-sm font-medium text-neutral-700"
        >
          상태 테스트
        </button>
      </div>
    </header>
  );
}
