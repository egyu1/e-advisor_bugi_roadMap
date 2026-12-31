import { Suspense } from "react";
import { EntryLoading } from "@/components/layout/EntryShell";
import { ActivityPlanner } from "@/features/roadmap/components/ActivityPlanner";

export default function RoadmapActivitiesPage() {
  return (
    <Suspense fallback={<EntryLoading variant="search" title="비교과 활동을 불러오고 있어요" />}>
      <ActivityPlanner />
    </Suspense>
  );
}
