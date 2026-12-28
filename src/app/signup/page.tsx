import { Suspense } from "react";
import { EntryLoading } from "@/components/layout/EntryShell";
import { CredentialForm } from "@/features/auth/components/CredentialForm";
export default function SignupPage() {
  const configured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
  return (
    <Suspense fallback={<EntryLoading />}>
      <CredentialForm mode="signup" configured={configured} />
    </Suspense>
  );
}
