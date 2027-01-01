import { ROUTES } from "@/constants/routes";
import type { BugiLoadingVariant } from "./loading-variants";

export const RESULT_REVEAL_MIN_MS = 1800;

export const RESULT_REVEALS = {
  roadmap: {
    label: "진로 로드맵",
    variant: "connect",
    title: "나의 진로 로드맵을 펼칠 준비를 하고 있어요",
    description: "다가올 학기의 계획을 부기와 함께 만나 보세요.",
    href: ROUTES.ROADMAP,
    backHref: ROUTES.CAREER_SETUP,
    backLabel: "진로 설정으로 돌아가기",
  },
  portfolio: {
    label: "최종 포트폴리오",
    variant: "match",
    title: "나의 포트폴리오를 펼칠 준비를 하고 있어요",
    description: "차곡차곡 담은 학업과 경험을 한눈에 확인해 보세요.",
    href: ROUTES.PORTFOLIO_PREVIEW,
    backHref: ROUTES.PORTFOLIO,
    backLabel: "포트폴리오 편집으로 돌아가기",
  },
} satisfies Record<
  string,
  {
    label: string;
    variant: BugiLoadingVariant;
    title: string;
    description: string;
    href: string;
    backHref: string;
    backLabel: string;
  }
>;

export type ResultRevealKind = keyof typeof RESULT_REVEALS;
