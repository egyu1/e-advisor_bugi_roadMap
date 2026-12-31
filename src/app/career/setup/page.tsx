import { Suspense } from "react";
import { EntryLoading } from "@/components/layout/EntryShell";
import { CareerSetup } from "@/features/career/components/CareerSetup";

export default function CareerSetupPage() {
  return (
    <Suspense fallback={<EntryLoading variant="connect" title="학업 조건을 불러오고 있어요" />}>
      <CareerSetup />
    </Suspense>
  );
}
