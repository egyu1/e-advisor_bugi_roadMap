"use client";

import { preview } from "@/mocks/preview.mock";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { EntryShell } from "@/components/layout/EntryShell";
import { Button, ButtonLink, Notice } from "@/components/ui";
import { ROUTES } from "@/constants/routes";
import { AuthResult } from "@/features/auth/components/AuthResult";
import { savePrototype } from "@/features/roadmap/model/prototype-store";
import { useState } from "react";
import { LoadingPreview } from "./LoadingPreview";

import { UiPreview } from "./UiPreview";

const STATES = [
  { id: "login-error", label: "로그인 실패" },
  { id: "confirm-error", label: "인증 만료" },
  { id: "recommend-error", label: "추천 실패" },
  { id: "no-results", label: "검색 결과 없음" },
  { id: "save-error", label: "저장 실패" },
  { id: "duplicate", label: "중복 과목" },
  { id: "pdf-error", label: "PDF 오류" },
];
const DETAILS = {
  "recommend-error": {
    section: "추천 실패",
    title: "추천을 불러오지 못했어요",
    description: "선택한 학기와 직무는 그대로 유지돼요.",
    primary: "다시 시도",
    href: ROUTES.ROADMAP_COURSES,
    secondary: "내 로드맵",
    back: ROUTES.ROADMAP,
    illustration: "failure",
  },
  "no-results": {
    section: "검색 결과",
    title: "조건에 맞는 과목이 없어요",
    description: "개설 학기나 이수구분 필터를 풀어 보세요.",
    primary: "필터 초기화",
    href: `${ROUTES.ROADMAP_COURSES}?needed=0&offered=0`,
    secondary: "내 로드맵",
    back: ROUTES.ROADMAP,
    illustration: "empty",
  },
  "save-error": {
    section: "저장 실패",
    title: "저장하지 못했어요",
    description: "편집 중인 내용은 남아 있어요. 다시 저장해 주세요.",
    primary: "다시 저장",
    href: ROUTES.ROADMAP,
    secondary: "계획으로",
    back: ROUTES.ROADMAP,
    illustration: "failure",
  },
  duplicate: {
    section: "중복 과목",
    title: "이미 담은 과목이에요",
    description:
      preview.duplicate +
      " · " +
      preview.summary +
      "\n기존 계획은 그대로 유지했어요.",
    primary: "담은 과목 보기",
    href: `${ROUTES.ROADMAP}?term=${preview.term}`,
    secondary: "다른 과목 찾기",
    back: ROUTES.ROADMAP_COURSES,
    illustration: "failure",
  },
  "link-error": {
    section: "링크 오류",
    title: "결과물 주소를 확인해 주세요",
    description: "https:// 로 시작하는 전체 주소를 입력해 주세요.",
    primary: "주소 수정",
    href: ROUTES.PORTFOLIO,
    secondary: "상태 미리보기",
    back: ROUTES.STATUS_PREVIEW,
    illustration: "campus",
  },
  "pdf-error": {
    section: "PDF 오류",
    title: "PDF를 만들지 못했어요",
    description: "작성한 초안은 그대로 남아 있어요.",
    primary: "다시 시도",
    href: ROUTES.PORTFOLIO_PREVIEW,
    secondary: "편집으로",
    back: ROUTES.PORTFOLIO,
    illustration: "failure",
  },
} as const;

export function StatusPreview() {
  const params = useSearchParams();
  const state = params.get("state");
  const router = useRouter();
  const [error, setError] = useState("");
  if (state === "loading") {
    const result =
      params.get("result") === "portfolio" || params.get("phase") === "match"
        ? "portfolio"
        : "roadmap";
    return <LoadingPreview key={result} initialResult={result} />;
  }
  if (state === "ui") return <UiPreview />;
  if (state === "login-error" || state === "confirm-error")
    return <AuthResult kind={state} preview />;
  const details =
    state && Object.hasOwn(DETAILS, state)
      ? DETAILS[state as keyof typeof DETAILS]
      : undefined;
  if (details)
    return (
      <EntryShell
        section={details.section}
        title={details.title}
        description={details.description}
        illustration={details.illustration}
      >
        {state === "save-error" ? (
          <Button
            onClick={() => {
              if (savePrototype()) router.push(ROUTES.ROADMAP);
              else
                setError(
                  "브라우저에 저장하지 못했습니다. 저장 공간 설정을 확인해 주세요.",
                );
            }}
          >
            {details.primary}
          </Button>
        ) : (
          <ButtonLink href={details.href} variant="primary">
            {details.primary}
          </ButtonLink>
        )}
        <ButtonLink href={details.back}>{details.secondary}</ButtonLink>
        {error && <Notice error>{error}</Notice>}
        <p className="entry-preview-note">
          Figma의 예외 상황 미리보기입니다. 실제 서버의 장애를 뜻하지 않습니다.
        </p>
      </EntryShell>
    );
  return (
    <EntryShell
      section="상태 미리보기"
      title="예외 상황 테스트"
      description="시연할 상황을 선택하세요."
      compact
    >
      {STATES.map((item, index) => (
        <ButtonLink
          key={item.id}
          href={`${ROUTES.STATUS_PREVIEW}?state=${item.id}`}
          variant={index === 0 ? "primary" : "secondary"}
        >
          {item.label}
        </ButtonLink>
      ))}
      <ButtonLink href={ROUTES.HOME}>시작으로</ButtonLink>
      <nav className="entry-preview-tools" aria-label="추가 미리보기">
        <Link
          className="entry-preview-link"
          href={ROUTES.STATUS_PREVIEW + "?state=loading"}
        >
          부기 로딩 애니메이션
        </Link>
        <Link
          className="entry-preview-link"
          href={ROUTES.STATUS_PREVIEW + "?state=ui"}
        >
          공통 UI 미리보기
        </Link>
        <Link
          className="entry-preview-link"
          href={ROUTES.STATUS_PREVIEW + "?state=link-error"}
        >
          링크 오류
        </Link>
      </nav>
    </EntryShell>
  );
}
