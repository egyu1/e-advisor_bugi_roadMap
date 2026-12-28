import { Suspense } from "react";
import { RoadmapPlanner } from "@/features/roadmap/components/RoadmapPlanner";

export default function RoadmapPage() {
  return (
    <Suspense
      fallback={
        <p className="p-8" role="status">
          화면을 불러오는 중입니다…
        </p>
      }
    >
      <RoadmapPlanner />
    </Suspense>
  );
}
