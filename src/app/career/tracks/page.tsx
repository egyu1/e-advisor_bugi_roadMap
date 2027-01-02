import { OnboardingGate } from "@/features/auth/components/Onboarding";
import { Suspense } from "react";
import { EntryLoading } from "@/components/layout/EntryShell";
import { TrackEntry } from "@/features/career/components/CareerEntry";
export default function CareerTracksPage() {
  return (
    <Suspense
      fallback={<EntryLoading title="관심 분야별 트랙을 준비하고 있어요" />}
    >
      <OnboardingGate>
        <TrackEntry />
      </OnboardingGate>
    </Suspense>
  );
}
