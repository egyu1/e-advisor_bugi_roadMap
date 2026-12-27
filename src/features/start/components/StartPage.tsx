import Link from "next/link";
import { StartHeader } from "@/components/layout/StartHeader";
import { ROUTES } from "@/constants/routes";

/**
 * 부기로드맵 V2 메인(시작) 화면 뼈대 컴포넌트
 * - 상단 헤더 (StartHeader)
 * - 좌측 영역: 상상부기 & 캠퍼스 비주얼 + 슬로건 슬롯
 * - 우측 영역: 시작 라벨, 메인 헤드라인, 설명, 로그인/회원가입 액션 영역
 *
 * 세부 디자인(컬러 토큰, 일러스트 에셋, 인터랙션)은 추후 단계에서 적용합니다.
 */
export function StartPage() {
  return (
    <div className="flex min-h-screen flex-col bg-neutral-50 text-neutral-900">
      <StartHeader locationLabel="한성대학교 / 시작" />

      <main className="mx-auto flex w-full max-w-6xl flex-1 items-center px-6 py-12">
        <div className="grid w-full grid-cols-1 items-center gap-12 lg:grid-cols-12">
          {/* 좌측: 일러스트 및 슬로건 영역 */}
          <section
            aria-label="서비스 대표 비주얼 영역"
            className="flex flex-col overflow-hidden rounded-2xl border border-dashed border-neutral-300 bg-white lg:col-span-5"
          >
            <div className="flex aspect-[4/5] w-full items-center justify-center bg-neutral-100 text-sm text-neutral-400">
              상상부기와 캠퍼스 일러스트 영역
            </div>
            <div className="border-t border-neutral-200 px-6 py-5">
              <p className="text-lg font-semibold text-neutral-800">
                한 걸음씩, 부기와 함께
              </p>
            </div>
          </section>

          {/* 우측: 시작 안내 및 인증 진입 영역 */}
          <section
            aria-label="시작 안내 및 인증 진입"
            className="flex flex-col gap-6 lg:col-span-7"
          >
            <div className="flex flex-col gap-3">
              <span className="text-sm font-semibold text-neutral-600">
                시작
              </span>
              <h1 className="text-3xl font-bold leading-tight tracking-tight text-neutral-900 sm:text-4xl">
                부기랑 함께,
                <br />내 진로를 그려봐!
              </h1>
              <p className="text-base text-neutral-600">
                한성대학교 학생을 위한 학기별 진로 설계
              </p>
            </div>

            <div className="flex max-w-md flex-col gap-3 pt-2">
              <Link
                href={ROUTES.LOGIN}
                className="flex h-12 w-full items-center justify-center rounded-lg bg-neutral-900 text-sm font-semibold text-white hover:bg-neutral-800"
              >
                로그인
              </Link>
              <Link
                href={ROUTES.SIGNUP}
                className="flex h-12 w-full items-center justify-center rounded-lg border border-neutral-300 bg-white text-sm font-semibold text-neutral-800 hover:bg-neutral-50"
              >
                회원가입
              </Link>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
