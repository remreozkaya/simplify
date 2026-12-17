"use client";

import WorkspaceShell from "@/components/planning/WorkspaceShell";
import MySemesters from "@/components/semesters/MySemesters";
import { useLanguage } from "@/lib/i18n/client";

export default function SemestersPage() {
  const { t } = useLanguage();
  return (
    <WorkspaceShell route="/semesters" title={t("navigation.semesters")}>
      <MySemesters />
    </WorkspaceShell>
  );
}
