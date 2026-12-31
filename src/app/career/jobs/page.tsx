import { Suspense } from "react";
import { EntryLoading } from "@/components/layout/EntryShell";
import { JobEntry } from "@/features/career/components/CareerEntry";

export default function CareerJobsPage() {
  return (
    <Suspense fallback={<EntryLoading variant="match" title="직무 목록을 준비하고 있어요" />}>
      <JobEntry />
    </Suspense>
  );
}
