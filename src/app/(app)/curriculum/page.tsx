"use client";

import { Suspense } from "react";

import CurriculumExplorer from "@/components/curriculum/CurriculumExplorer";
import WorkspaceShell from "@/components/planning/WorkspaceShell";
import { useLanguage } from "@/lib/i18n/client";

export default function CurriculumPage() {
  const { t } = useLanguage();
  return (
    <WorkspaceShell route="/curriculum" title={t("page.curriculumTitle")}>
      <Suspense fallback={<p role="status">{t("page.loadingCurriculum")}</p>}>
        <CurriculumExplorer />
      </Suspense>
    </WorkspaceShell>
  );
}
