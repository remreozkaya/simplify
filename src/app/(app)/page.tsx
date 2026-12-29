"use client";

import Link from "next/link";
import ToolIllustration from "@/components/ToolIllustration";
import PlanningChecklist from "@/components/planning/PlanningChecklist";
import PageShell from "@/components/PageShell";
import { useProfile } from "@/components/profile/ProfileProvider";
import { useLanguage } from "@/lib/i18n/client";
import { localizedAcademicName } from "@/lib/i18n";
import { planningTools } from "@/lib/navigation";
import { isProfileComplete } from "@/lib/profile/types";
import { orderedEnrollments } from "@/lib/profile/validation";

export default function Home() {
  const { language, t } = useLanguage();
  const { profile } = useProfile();
  const enrollments = orderedEnrollments(profile.programEnrollments);
  const complete = isProfileComplete(profile);
  return (
    <PageShell title={t("home.title")} home header={
      <header className="mx-auto max-w-3xl pb-7 text-center sm:pb-9">
        <h1 className="text-3xl font-semibold leading-tight tracking-tight text-slate-950 dark:text-white sm:text-4xl">
          {t("home.heroTitleLine1")}<br />{t("home.heroTitleLine2")}
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-base leading-6 text-slate-600 dark:text-slate-300">{t("home.description")}</p>
        <div className="mt-5 flex flex-col justify-center gap-2 sm:flex-row">
          <Link href={complete ? "/semester-planner" : "/profile"} className="rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700">{t("home.startPlanning")} <span aria-hidden="true">→</span></Link>
          <Link href="/curriculum" className="rounded-lg bg-slate-100 px-5 py-3 text-sm font-semibold text-slate-900 hover:bg-slate-200 dark:bg-slate-800 dark:text-white dark:hover:bg-slate-700">{t("home.exploreCurriculum")}</Link>
        </div>
      </header>
    }>
      <section aria-labelledby="workspace-programs" className="mb-8 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 id="workspace-programs" className="font-semibold text-slate-950 dark:text-white">{t("home.yourPrograms")}</h2>
            <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-300">{t(complete ? "home.programsDescription" : "navigation.profileIncompleteDescription")}</p>
          </div>
          <Link href="/profile" className={`rounded-lg px-4 py-2 text-sm font-semibold ${complete ? "border border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800" : "bg-blue-600 text-white hover:bg-blue-700"}`}>{t(complete ? "navigation.viewProfile" : "profile.complete")}</Link>
        </div>
        {enrollments.length ? <ul className="mt-4 grid gap-3 lg:grid-cols-3">
          {enrollments.map(enrollment => <li key={enrollment.id} className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800">
            <p className="text-xs font-semibold text-blue-700 dark:text-blue-300">{t(enrollment.type === "main" ? "academicPrograms.main" : enrollment.type === "double-major" ? "academicPrograms.doubleMajor" : "academicPrograms.minor")}</p>
            <p className="mt-1 break-words text-sm font-semibold text-slate-950 dark:text-white">{localizedAcademicName({name:enrollment.programName, nameTr:enrollment.programNameTr, nameEn:enrollment.programNameEn}, language)}</p>
            <p className="mt-1 break-words text-xs leading-5 text-slate-500 dark:text-slate-400">{localizedAcademicName({name:enrollment.curriculumPlanName, nameTr:enrollment.curriculumPlanNameTr, nameEn:enrollment.curriculumPlanNameEn}, language)}</p>
            {enrollment.selectionRequiresReview ? <p className="mt-2 text-xs font-medium text-amber-800 dark:text-amber-300">{t("academicPrograms.selectionReview")}</p> : null}
          </li>)}
        </ul> : null}
      </section>

      <PlanningChecklist />

      <section aria-labelledby="planning-tools">
        <h2 id="planning-tools" className="mb-5 text-2xl font-semibold text-slate-950 dark:text-white">{t("home.tools")}</h2>
        <div className="grid gap-3 md:grid-cols-2">
          {planningTools.map(tool => <Link key={tool.href} href={tool.href} className="group flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 transition-colors hover:border-blue-300 focus-visible:outline-blue-600 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-400 sm:gap-5 sm:p-4">
            <ToolIllustration href={tool.href} className="w-20 shrink-0 sm:w-28" />
            <div className="min-w-0 flex-1"><h3 className="text-base font-semibold text-slate-950 sm:text-lg dark:text-white">{t(tool.label)}</h3></div>
            <span aria-hidden="true" className="text-lg text-blue-700 dark:text-blue-300">→</span>
          </Link>)}
        </div>
      </section>
    </PageShell>
  );
}
