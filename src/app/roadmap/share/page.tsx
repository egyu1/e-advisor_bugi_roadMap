import { Suspense } from "react";
import { RoadmapShare } from "@/features/roadmap/components/RoadmapShare";

export default function RoadmapSharePage() {
  return (
    <Suspense fallback={null}>
      <RoadmapShare />
    </Suspense>
  );
}
