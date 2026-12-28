import { ProfileStart } from "@/features/auth/components/ProfileStart";
export default function ProfilePage() {
  const configured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
  return <ProfileStart configured={configured} />;
}
