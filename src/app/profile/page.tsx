import { OnboardingGate } from "@/features/auth/components/Onboarding";
import { ProfileStart } from "@/features/auth/components/ProfileStart";
export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; preview?: string }>;
}) {
  const { view, preview } = await searchParams;
  const configured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
  if (view === "info") return <ProfileStart configured={configured} info />;
  return (
    <OnboardingGate>
      <ProfileStart configured={configured && preview !== "1"} info={false} />
    </OnboardingGate>
  );
}
