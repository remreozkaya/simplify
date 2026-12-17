"use client";

import GraduationCalculator from "@/components/curriculum/GraduationCalculator";
import WorkspaceShell from "@/components/planning/WorkspaceShell";
import { useLanguage } from "@/lib/i18n/client";

export default function GraduationCalculatorPage() {
  const { t } = useLanguage();
  return (
    <WorkspaceShell route="/graduation-calculator" title={t("navigation.graduationCalculator")}>
      <GraduationCalculator />
    </WorkspaceShell>
  );
}
