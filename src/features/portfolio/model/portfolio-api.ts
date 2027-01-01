import type { Activity } from "./portfolio-mock";
import type { PortfolioPreviewMode } from "@/types/domain";

// dev의 src/lib/api/portfolios.ts와 동일한 전송 형식.
export type PortfolioItem = {
  title: string;
  description?: string;
  link?: string;
  selected?: boolean;
};
export type Portfolio = {
  id: string;
  title: string;
  intro: string | null;
  purpose: PortfolioPreviewMode;
  roadmapId: string | null;
  items: PortfolioItem[];
};

// API 항목에는 ID가 없다. 같은 시점의 항목과 화면 정보만 순서대로 짝지어 보관한다.
export type PortfolioSnapshot = {
  portfolio: Portfolio;
  details: Omit<Activity, keyof PortfolioItem>[];
};
export function splitPortfolio(
  header: Omit<Portfolio, "items">,
  activities: Activity[],
): PortfolioSnapshot {
  const items: PortfolioItem[] = [];
  const details = activities.map(
    ({ title, description, link, selected, ...detail }) => {
      items.push({ title, description, link, selected: selected ?? false });
      return detail;
    },
  );
  return { portfolio: { ...header, items }, details };
}
export function joinActivities({
  portfolio,
  details,
}: PortfolioSnapshot): Activity[] {
  if (portfolio.items.length !== details.length)
    throw Error("활동 정보와 항목 수가 다릅니다.");
  return portfolio.items.map((item, index) => ({
    ...details[index],
    ...item,
    selected: item.selected !== false,
  }));
}
export function validationError({ items, intro, title }: Portfolio) {
  if (!title.trim() || title.length > 200)
    return "제목은 1~200자로 입력해 주세요.";
  if ((intro?.length ?? 0) > 5000) return "소개는 5000자 이내로 입력해 주세요.";
  if (items.length > 100 || JSON.stringify(items).length > 100000)
    return "활동은 최대 100건이며 전체 내용은 100,000자 이내여야 합니다.";
  for (const item of items) {
    if (
      !item.title.trim() ||
      item.title.length > 200 ||
      (item.description?.length ?? 0) > 5000
    )
      return "활동명은 1~200자, 설명은 5000자 이내로 입력해 주세요.";
    if (
      item.link &&
      (item.link.length > 2048 ||
        !URL.canParse(item.link) ||
        !["http:", "https:"].includes(new URL(item.link).protocol))
    )
      return "HTTP(S) 링크를 2048자 이내로 입력해 주세요.";
  }
  return null;
}
