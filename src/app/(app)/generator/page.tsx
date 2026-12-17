"use client";

import WeeklyCalendar from "@/components/calendar/WeeklyCalendar";
import WorkspaceShell from "@/components/planning/WorkspaceShell";
import { useLanguage } from "@/lib/i18n/client";

export default function GeneratorPage() {
  const { t } = useLanguage();
  return (
    <WorkspaceShell route="/generator" title={t("navigation.scheduleGenerator")}>
      <WeeklyCalendar view="generator" />
    </WorkspaceShell>
  );
}
