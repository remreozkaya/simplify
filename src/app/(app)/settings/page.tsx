import SettingsPage from "@/components/SettingsPage";
import { requireUser } from "@/lib/auth/session";

export default async function SettingsRoute() {
  await requireUser("/settings");
  return <SettingsPage deletionAvailable={Boolean(process.env.SUPABASE_SECRET_KEY?.trim())} />;
}
