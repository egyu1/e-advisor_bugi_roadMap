// dev의 src/lib/api/portfolios.ts와 동일한 전송 형식.
export type PortfolioItem = {
  title: string;
  description?: string;
  link?: string;
  selected?: boolean;
};

export const labels = {
  project: "프로젝트",
  award: "수상 내역",
  certificate: "자격증",
};
export type Kind = keyof typeof labels;
export const kinds = Object.keys(labels) as Kind[];
export type Photo = { caption: string; src?: string };
export type Activity = PortfolioItem & {
  id: string;
  kind: Kind;
  term: string;
  date: string;
  end?: string;
  role?: string;
  team?: string;
  photos?: Photo[];
  file?: { name: string; src?: string };
  problem?: string;
  result?: string;
  organizer?: string;
  prize?: string;
  projectId?: string;
  entry?: string;
  expires?: string;
  number?: string;
  reason?: string;
};
