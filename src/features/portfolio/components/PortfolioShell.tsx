import type { ReactNode } from "react";
import { AdvisorShell } from "@/components/layout/AdvisorShell";
import { ROUTES } from "@/constants/routes";
import { usePortfolio } from "../model/portfolio-store";

export function PortfolioShell({
  title,
  description,
  actions,
  children,
}: {
  title: string;
  description: string;
  actions: ReactNode;
  children: ReactNode;
}) {
  const { student } = usePortfolio();
  return (
    <div className="pf">
      <AdvisorShell
        activeHref={ROUTES.PORTFOLIO}
        studentSummary={student.major + " · " + student.grade + "학년"}
        title={title}
        description={description}
        actions={actions}
      >
        {children}
      </AdvisorShell>
    </div>
  );
}
