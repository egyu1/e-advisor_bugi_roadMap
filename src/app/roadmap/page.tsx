import { Suspense } from "react";
import { RoadmapPlanner } from "@/features/roadmap/components/RoadmapPlanner";
import { EntryLoading } from "@/components/layout/EntryShell";

export default function RoadmapPage() {
  return (
    <Suspense
      fallback={
        <EntryLoading variant="connect" title="학기별 계획을 불러오고 있어요" />
      }
    >
      <RoadmapPlanner />
    </Suspense>
  );
}
