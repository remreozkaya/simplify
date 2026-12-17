"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import ProfilePrompt from "@/components/profile/ProfilePrompt";
import { averageLoad, combinedGraduationPlan, isCreditLimit, type PlanEntry } from "@/lib/curriculum/graduationPlan";
import { formatCredits, localizedAcademicName, localizedCourseTitle, localizedElectiveTitle, localizeRuntimeMessage } from "@/lib/i18n";
import { useLanguage } from "@/lib/i18n/client";
import CurriculumWarnings from "./CurriculumWarnings";
import ProgramTabs, { programPanelId, programTabId } from "./ProgramTabs";
import { useProgramAudits, type ProgramAudit } from "./useProgramAudits";

const panel = "overflow-hidden ui-panel";
const field = "ui-field mt-1 block text-base";

function ProgramLabels({ indexes, labels }: { indexes: number[]; labels: string[] }) {
  if (labels.length < 2) return null;
  return (
    <span className="inline-flex flex-wrap gap-1">
      {indexes.map(index => (
        <span key={index} className={`rounded-md px-2 py-0.5 text-xs font-medium ${index === 0
          ? "bg-selected text-primary"
          : "bg-course-indigo text-foreground"}`}>
          {labels[index]}
        </span>
      ))}
    </span>
  );
}

function Requirements({ entries, labels }: { entries: PlanEntry[]; labels: string[] }) {
  const { language, t } = useLanguage();
  return (
    <ul className="divide-y divide-divider">
      {entries.map(({ key, programIndexes, item, credit, failed, failedCode }) => (
        <li key={key} className="flex items-center justify-between gap-4 px-5 py-3 text-sm">
          <div>
            <div className="flex flex-wrap items-center gap-2 font-semibold">
              {item.kind === "course" ? item.code : failedCode ?? t("common.elective")}
              <ProgramLabels indexes={programIndexes} labels={labels} />
              {failed && <span className="rounded-md bg-warning/10 px-2 py-0.5 text-xs text-warning">{t("graduationPlan.retake")}</span>}
            </div>
            <div className="mt-1 text-slate-600 dark:text-slate-300">
              {item.kind === "course" ? localizedCourseTitle(item, language) : localizedElectiveTitle(item, language)}
            </div>
          </div>
          <span className="shrink-0 rounded-lg bg-subtle px-2 py-1 font-semibold tabular-nums">{formatCredits(credit)}<span className="sr-only"> {t("common.credit")}</span></span>
        </li>
      ))}
    </ul>
  );
}

// Spring and fall are consecutive half-years, starting with spring.
function currentTerm() {
  const now = new Date();
  return now.getFullYear() * 2 + (now.getMonth() < 1 ? -1 : now.getMonth() < 8 ? 0 : 1);
}

const noAdditionalPrograms: ProgramAudit[] = [];

export function PlanView({ audit, additional = noAdditionalPrograms }: { audit: ProgramAudit; additional?: ProgramAudit[] }) {
  const { language, t } = useLanguage();
  const { curriculum } = audit;
  const majors = useMemo(() => [audit, ...additional], [audit, additional]);
  const labels = majors.map((source, index) => index === 0 ? t("academicPrograms.main") :
    additional.length === 1 ? t("academicPrograms.doubleMajor") : source.enrollment.programCode);
  const [current] = useState(currentTerm);
  const average = averageLoad(curriculum);
  const [limit, setLimit] = useState(String(average));
  const valid = isCreditLimit(Number(limit));
  const plan = useMemo(
    () => combinedGraduationPlan(majors, current % 2 ? "fall" : "spring", Number(limit) || 0),
    [majors, current, limit],
  );
  const timeline = valid && plan.terms.length
    ? plan.terms.map((planTerm, index) => ({ term: current + index, planTerm }))
    : [{ term: current, planTerm: null }];
  // The academic year is named for the fall that starts it.
  const label = (term: number) => {
    const year = Math.floor((term - 1) / 2);
    return `${year}-${year + 1} ${t(term % 2 ? "graduationPlan.fall" : "graduationPlan.spring")}`;
  };

  return (
    <div className="space-y-5 text-slate-950 dark:text-white">
      <section className="ui-panel grid items-center gap-4 p-5 sm:grid-cols-2 sm:p-6 lg:grid-cols-[minmax(0,1fr)_14rem_auto]">
        <div className="min-w-0 [overflow-wrap:anywhere] sm:col-span-full lg:col-span-1">
          <h2 className="text-xl font-semibold">{majors.map(source => source.program ? localizedAcademicName(source.program, language) : source.curriculum.title).join(" + ")}</h2>
          <p aria-live="polite" className="mt-2 font-semibold text-primary tabular-nums">
            {t("graduationPlan.remaining", { count: plan.count })}
            {valid && plan.terms.length > 0 && !plan.remaining.length && <> · {t("graduationPlan.finish")} {label(current + plan.terms.length - 1)}</>}
          </p>
        </div>
        {plan.count > 0 && <>
          <label className="text-sm font-medium">{t("graduationPlan.limit")}
            <input className={field} type="number" inputMode="numeric" min="1" step="1" required value={limit} aria-invalid={!valid}
              onChange={event => {
                const { value, valueAsNumber } = event.currentTarget;
                if (value === "" || isCreditLimit(valueAsNumber)) setLimit(value);
              }} />
          </label>
          <button type="button" className="ui-secondary self-end" onClick={() => setLimit(String(average))}>
            {t("graduationPlan.average")} {average}
          </button>
        </>}
      </section>
      <CurriculumWarnings hidePrerequisiteWarnings warnings={majors.flatMap(source => source.curriculum.warnings)} />
      {!plan.count ? <p className={panel + " p-5"}>{t("graduationPlan.done")}</p> :
        !valid ? <p role="alert">{t("graduationPlan.invalid")}</p> :
        plan.remaining.length > 0 && <section className={panel}>
          <div className="bg-amber-50 p-5 text-amber-950 dark:bg-amber-950 dark:text-amber-100">
            <h3 className="font-semibold">{t("graduationPlan.review")}</h3>
            <p className="mt-1 text-sm">{t("graduationPlan.reviewHelp")}</p>
          </div>
          <Requirements labels={labels} entries={plan.remaining} />
        </section>}
      <div className="grid items-start gap-5 lg:grid-cols-2">
        {timeline.map(({ term, planTerm }) => (
          <section className={`${panel} ${term % 2 ? "lg:col-start-1" : "lg:col-start-2"}`} key={term}>
            <header className={`flex flex-wrap items-center justify-between gap-2 px-5 py-4 ${term % 2 ? "bg-course-peach" : "bg-course-sage"}`}>
              <h3 className="flex items-center gap-3 text-lg font-semibold">
                <span aria-hidden className={`size-3 rounded-full ${term % 2 ? "bg-copper" : "bg-primary"}`} />
                {label(term)}
              </h3>
              {term === current && (
                <span className="rounded-lg bg-surface px-3 py-1 text-xs font-semibold text-copper">{t("semesters.current")}</span>
              )}
              {planTerm && (
                <span className="text-sm font-semibold tabular-nums">{formatCredits(planTerm.credits)} / {Number(limit)} {t("common.credit")}</span>
              )}
            </header>
            {planTerm && (
              <div aria-hidden="true" className="h-1.5 bg-subtle">
                <div className="h-full bg-primary" style={{ width: `${Math.min(100, 100 * planTerm.credits / Number(limit))}%` }} />
              </div>
            )}
            {planTerm ? (
              planTerm.entries.length ? <Requirements labels={labels} entries={planTerm.entries} /> : <p className="p-5 text-sm">{t("graduationPlan.empty")}</p>
            ) : <div aria-hidden="true" className="h-14" />}
          </section>
        ))}
      </div>
      <p className="text-sm leading-6 text-slate-600 dark:text-slate-300">{t("graduationPlan.assumptions")}{" "}
        <Link className="font-semibold text-blue-700 underline dark:text-blue-300" href="/graduation-calculator">{t("navigation.graduationCalculator")}</Link>
      </p>
    </div>
  );
}

export default function GraduationPlan() {
  const { language, t } = useLanguage();
  const { audits, activeAudit, setActiveEnrollmentId, loading, error } = useProgramAudits("plan");
  if (loading) return <p role="status">{t("graduationCalculator.loadingPrograms")}</p>;
  if (error) return <p role="alert">{localizeRuntimeMessage(language, error, { fallback: true })}</p>;
  if (!activeAudit) return <ProfilePrompt tool="graduationPlan" />;
  const main = audits.find(source => source.enrollment.type === "main") ?? audits[0];
  const additional = audits.filter(source => source !== main && source.enrollment.type === "double-major");
  const views = [main, ...audits.filter(source => source !== main && source.enrollment.type === "minor")];
  const combined = <PlanView key={[main, ...additional].map(source => source.curriculum.planId).join("-")} audit={main} additional={additional} />;
  if (views.length === 1) return combined;
  const id = activeAudit.enrollment.id;
  return (
    <div className="space-y-5">
      <ProgramTabs enrollments={views.map(source => source.enrollment)} activeEnrollmentId={id} onSelect={setActiveEnrollmentId} />
      {views.map(source => (
        <div key={source.enrollment.id} hidden={source.enrollment.id !== id} role="tabpanel"
          id={programPanelId(source.enrollment.id)} aria-labelledby={programTabId(source.enrollment.id)}>
          {source === main ? combined : <PlanView key={source.curriculum.planId} audit={source} />}
        </div>
      ))}
    </div>
  );
}
