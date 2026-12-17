"use client";

import Bosphorus from "@/components/planning/Bosphorus";
import Link from "next/link";
import PlanningChecklist from "@/components/planning/PlanningChecklist";
import PageShell from "@/components/PageShell";
import { useProfile } from "@/components/profile/ProfileProvider";
import { useLanguage } from "@/lib/i18n/client";
import { localizedAcademicName } from "@/lib/i18n";
import { planningTools } from "@/lib/navigation";
import { isProfileComplete } from "@/lib/profile/types";
import { orderedEnrollments } from "@/lib/profile/validation";

const toolStyles = {
  "/semester-planner": ["bg-course-sea", "home.semesterHint"],
  "/weekly-planner": ["bg-course-sage", "home.weeklyHint"],
  "/generator": ["bg-course-lilac", "home.generatorHint"],
  "/curriculum": ["bg-course-wheat", "home.curriculumHint"],
  "/graduation-calculator": ["bg-course-peach", "home.calculatorHint"],
  "/semesters": ["bg-course-rose", "home.semestersHint"],
  "/graduation-plan": ["bg-course-turquoise", "home.graduationHint"],
} as const;

function ToolIcon({ index }: { index: number }) {
  const paths = [
    "M4 5h16v15H4zM8 3v4M16 3v4M4 10h16M8 14h3M8 17h6",
    "M4 5h16v15H4zM4 10h16M9 10v10M14 10v10M4 15h16",
    "M4 6h16M4 12h16M4 18h16M8 3v6M16 9v6M10 15v6",
    "M12 3v6M5 15v6M19 15v6M5 15V9h14v6M9 3h6M2 21h6M16 21h6",
    "M6 3h12v18H6zM9 7h6M9 11h1M14 11h1M9 15h1M14 15h1",
    "M4 4h16v16H4zM4 9h16M8 2v4M16 2v4M8 13h3M8 17h7",
    "M3 7l9-4 9 4-9 4zM6 9v5q6 5 12 0V9M21 7v9",
  ];
  return <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[index]} /></svg>;
}

export default function Home() {
  const { language, t } = useLanguage();
  const { profile } = useProfile();
  const enrollments = orderedEnrollments(profile.programEnrollments);
  const complete = isProfileComplete(profile);
  const name = profile.name.trim();
  const header = (
    <header className="relative mb-7 overflow-hidden rounded-3xl bg-selected">
      <div className="relative z-10 px-5 pt-6 sm:px-8 md:w-[56%] md:py-9 lg:px-10 lg:py-11">
        <h1 className="ui-title lg:text-[2.625rem]">
          {name ? t("home.greeting", { name }) : t("home.welcome")}
        </h1>
        <p className="mt-2 text-sm leading-6 text-muted sm:text-base">
          {t(complete ? "home.description" : "home.setupDescription")}
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-1">
          <Link href={complete ? "/semester-planner" : "/profile"} className="ui-action">
            {t(complete ? "home.startPlanning" : "profile.complete")} <span aria-hidden="true">→</span>
          </Link>
          <Link href="/curriculum" className="inline-flex min-h-11 items-center text-sm font-semibold text-primary hover:underline">
            {t("home.exploreCurriculum")}
          </Link>
        </div>
      </div>
      <Bosphorus />
    </header>
  );

  return (
    <PageShell title={t("home.title")} home header={header}>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(320px,1fr)]">
        <section aria-labelledby="planning-tools" className="min-w-0">
          <h2 id="planning-tools" className="ui-heading mb-4 text-xl">{t("home.tools")}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {planningTools.map((tool, index) => {
              const [color, hint] = toolStyles[tool.href];
              return (
                <Link key={tool.href} href={tool.href} className="ui-panel group flex items-start gap-3 p-4 transition-colors hover:border-primary/60 hover:bg-selected/50 sm:last:odd:col-span-2 xl:p-5">
                  <span className={`grid size-11 shrink-0 place-items-center rounded-xl ${color}`}>
                    <ToolIcon index={index} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold leading-5 tracking-tight">{t(tool.label)}</h3>
                    <p className="mt-1 text-sm leading-5 text-muted">{t(hint)}</p>
                  </div>
                  <span aria-hidden="true" className="text-primary motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5">→</span>
                </Link>
              );
            })}
          </div>
        </section>
        <div className="grid min-w-0 gap-5 sm:grid-cols-2 lg:grid-cols-1">
          <PlanningChecklist />
          <section aria-labelledby="workspace-programs" className="ui-panel min-w-0 p-5 only:col-span-full">
            <div className="flex flex-wrap items-center justify-between gap-x-3">
              <h2 id="workspace-programs" className="ui-heading">{t("home.yourPrograms")}</h2>
              <Link href="/profile" className="inline-flex min-h-11 items-center text-sm font-semibold text-primary hover:underline">
                {t("navigation.viewProfile")} <span aria-hidden="true" className="ml-1">↗</span>
              </Link>
            </div>
            {enrollments.length ? (
              <ul className="divide-y divide-divider [overflow-wrap:anywhere]">
                {enrollments.map(item => (
                  <li key={item.id} className="py-3 last:pb-0">
                    <p className="text-xs font-semibold text-copper">
                      {t(item.type === "main" ? "academicPrograms.main" : item.type === "double-major" ? "academicPrograms.doubleMajor" : "academicPrograms.minor")}
                    </p>
                    <p className="mt-1 font-semibold">
                      {localizedAcademicName({ name: item.programName, nameTr: item.programNameTr, nameEn: item.programNameEn }, language)}
                    </p>
                    <p className="mt-1 text-sm text-muted">
                      {localizedAcademicName({ name: item.curriculumPlanName, nameTr: item.curriculumPlanNameTr, nameEn: item.curriculumPlanNameEn }, language)}
                    </p>
                    {item.selectionRequiresReview && <p className="mt-2 text-sm text-warning">{t("academicPrograms.selectionReview")}</p>}
                  </li>
                ))}
              </ul>
            ) : <p className="mt-2 text-sm text-muted">{t("home.emptyPrograms")}</p>}
          </section>
        </div>
      </div>
    </PageShell>
  );
}
