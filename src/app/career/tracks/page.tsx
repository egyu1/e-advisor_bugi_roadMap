import { Suspense } from "react";
import { EntryLoading } from "@/components/layout/EntryShell";
import { TrackEntry } from "@/features/career/components/CareerEntry";
export default function CareerTracksPage() {
  return (
    <Suspense fallback={<EntryLoading />}>
      <TrackEntry />
    </Suspense>
  );
}
