import { Suspense } from "react";
import { EntryLoading } from "@/components/layout/EntryShell";
import { SeniorRoadmaps } from "@/features/senior/components/SeniorRoadmaps";

export default function SeniorRoadmapsPage() {
  return (
    <Suspense fallback={<EntryLoading variant="search" title="선배 로드맵을 불러오고 있어요" />}>
      <SeniorRoadmaps />
    </Suspense>
  );
}
