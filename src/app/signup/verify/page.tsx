import { Suspense } from "react";
import { EntryLoading } from "@/components/layout/EntryShell";
import { VerifyEmail } from "@/features/auth/components/VerifyEmail";
export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<EntryLoading />}>
      <VerifyEmail />
    </Suspense>
  );
}
