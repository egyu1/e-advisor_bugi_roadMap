import { Suspense } from "react";
import { EntryLoading } from "@/components/layout/EntryShell";
import { Login } from "@/features/auth/components/Login";
export default function LoginPage() {
  const configured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
  return (
    <Suspense fallback={<EntryLoading />}>
      <Login configured={configured} />
    </Suspense>
  );
}
