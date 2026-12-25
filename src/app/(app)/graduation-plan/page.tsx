"use client";

import PageShell from "@/components/PageShell";
import GraduationPlan from "@/components/curriculum/GraduationPlan";
import { useLanguage } from "@/lib/i18n/client";

export default function GraduationPlanPage() {
  const { t } = useLanguage();
  return (
    <PageShell title={t("navigation.graduationPlan")} description={t("graduationPlan.description")}>
      <GraduationPlan />
    </PageShell>
  );
}
