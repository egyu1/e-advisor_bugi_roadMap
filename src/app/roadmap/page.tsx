import { Suspense } from "react";
import { RoadmapPlanner } from "@/features/roadmap/components/RoadmapPlanner";
import { EntryLoading } from "@/components/layout/EntryShell";
import { ResultReveal } from "@/components/loading/ResultReveal";

export default function RoadmapPage() {
  return (
    <Suspense fallback={<EntryLoading />}>
      <ResultReveal kind="roadmap">
        <RoadmapPlanner />
      </ResultReveal>
    </Suspense>
  );
}
