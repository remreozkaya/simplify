import LocalizedText from "@/components/LocalizedText";
import PageShell from "@/components/PageShell";
import PrivacyControls from "@/components/legal/PrivacyControls";
import { requireUser } from "@/lib/auth/session";

export default async function DataSettingsPage() {
  await requireUser("/profile/data");

  return (
    <PageShell reading title={<LocalizedText translationKey="navigation.dataPrivacy" />}>
      <PrivacyControls
        account
        deletionAvailable={Boolean(process.env.SUPABASE_SECRET_KEY?.trim())}
      />
    </PageShell>
  );
}
