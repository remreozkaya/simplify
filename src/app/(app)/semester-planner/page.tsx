"use client";

import SmartSemesterPlanner from "@/components/semester-planner/SmartSemesterPlanner";
import WorkspaceShell from "@/components/planning/WorkspaceShell";
import { useLanguage } from "@/lib/i18n/client";

export default function SemesterPlannerPage() {
  const { t } = useLanguage();
  return (
    <WorkspaceShell route="/semester-planner" title={t("navigation.semesterPlanner")}>
      <SmartSemesterPlanner />
    </WorkspaceShell>
  );
}
