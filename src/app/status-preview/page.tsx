import { Suspense } from "react";
import { EntryLoading } from "@/components/layout/EntryShell";
import { StatusPreview } from "@/features/start/components/StatusPreview";
export default function StatusPreviewPage() {
  return (
    <Suspense fallback={<EntryLoading />}>
      <StatusPreview />
    </Suspense>
  );
}
