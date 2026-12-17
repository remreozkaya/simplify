"use client";

import WorkspaceShell from "@/components/planning/WorkspaceShell";
import GraduationPlan from "@/components/curriculum/GraduationPlan";
import { useLanguage } from "@/lib/i18n/client";

export default function GraduationPlanPage() {
  const { t } = useLanguage();
  return (
    <WorkspaceShell route="/graduation-plan" title={t("navigation.graduationPlan")} description={t("graduationPlan.description")}>
      <GraduationPlan />
    </WorkspaceShell>
  );
}
