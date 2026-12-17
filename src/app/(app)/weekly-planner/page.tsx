"use client";

import WeeklyCalendar from "@/components/calendar/WeeklyCalendar";
import WorkspaceShell from "@/components/planning/WorkspaceShell";
import { useLanguage } from "@/lib/i18n/client";

export default function WeeklyPlannerPage() {
  const { t } = useLanguage();
  return (
    <WorkspaceShell route="/weekly-planner" title={t("navigation.weeklyPlanner")}>
      <WeeklyCalendar view="planner" />
    </WorkspaceShell>
  );
}
