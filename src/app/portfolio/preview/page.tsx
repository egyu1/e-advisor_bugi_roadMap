import { PortfolioPreview } from "@/features/portfolio/components/PortfolioPreview";
import { ResultReveal } from "@/components/loading/ResultReveal";

export default function PortfolioPreviewPage() {
  return (
    <ResultReveal kind="portfolio">
      <PortfolioPreview />
    </ResultReveal>
  );
}
