import { providerSupportsPassword } from "@/lib/profile/password";
import SettingsPage from "@/components/SettingsPage";
import { requireUser } from "@/lib/auth/session";

export default async function SettingsRoute() {
  const user = await requireUser("/settings");
  return (
    <SettingsPage
      email={user.email ?? ""}
      canChangePassword={providerSupportsPassword(user.app_metadata)}
      deletionAvailable={Boolean(process.env.SUPABASE_SECRET_KEY?.trim())}
    />
  );
}
