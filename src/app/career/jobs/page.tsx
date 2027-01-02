import { OnboardingGate } from "@/features/auth/components/Onboarding";
import { Suspense } from "react";
import { EntryLoading } from "@/components/layout/EntryShell";
import { JobEntry } from "@/features/career/components/JobEntry";
export default function CareerJobsPage() {
  return (
    <Suspense fallback={<EntryLoading />}>
      <OnboardingGate>
        <JobEntry />
      </OnboardingGate>
    </Suspense>
  );
}
