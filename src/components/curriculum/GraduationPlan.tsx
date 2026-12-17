"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type Dispatch, type SetStateAction } from "react";
import ProfilePrompt from "@/components/profile/ProfilePrompt";
import { averageLoad, combinedGraduationPlan, type PlanEntry, type Season } from "@/lib/curriculum/graduationPlan";
import { formatCredits, localizedAcademicName, localizedCourseTitle, localizedElectiveTitle, localizeRuntimeMessage } from "@/lib/i18n";
import { useLanguage } from "@/lib/i18n/client";
import type { ItuCurriculum } from "@/lib/itu/curriculum/types";
import { useSemesterReference } from "./useSemesterReference";
import CurriculumWarnings from "./CurriculumWarnings";
import ProgramTabs, { programPanelId, programTabId } from "./ProgramTabs";
import { useProgramAudits, type ProgramAudit } from "./useProgramAudits";

const panel = "overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900";
const field = "mt-1 block min-h-11 w-full rounded-lg border border-slate-600 bg-slate-900 px-3 text-base text-white";

function ProgramLabels({ indexes, labels }: { indexes: number[]; labels: string[] }) {
  if (labels.length < 2) return null;
  return (
    <span className="inline-flex flex-wrap gap-1">
      {indexes.map(index => (
        <span key={index} className={`rounded-md px-2 py-0.5 text-xs font-medium ${index === 0
          ? "bg-blue-50 text-blue-800 dark:bg-blue-950 dark:text-blue-200"
          : "bg-teal-50 text-teal-800 dark:bg-teal-950 dark:text-teal-200"}`}>
          {labels[index]}
        </span>
      ))}
    </span>
  );
}

function Requirements({ entries, labels }: { entries: PlanEntry[]; labels: string[] }) {
  const { language, t } = useLanguage();
  return (
    <ul className="divide-y divide-slate-100 dark:divide-slate-800">
      {entries.map(({ key, programIndexes, item, credit, failed, failedCode }) => (
        <li key={key} className="flex items-center justify-between gap-4 px-5 py-3 text-sm">
          <div>
            <div className="flex flex-wrap items-center gap-2 font-semibold">
              {item.kind === "course" ? item.code : failedCode ?? t("common.elective")}
              <ProgramLabels indexes={programIndexes} labels={labels} />
              {failed && <span className="rounded-md bg-amber-100 px-2 py-0.5 text-xs text-amber-900">{t("graduationPlan.retake")}</span>}
            </div>
            <div className="mt-1 text-slate-600 dark:text-slate-300">
              {item.kind === "course" ? localizedCourseTitle(item, language) : localizedElectiveTitle(item, language)}
            </div>
          </div>
          <span className="font-medium tabular-nums">{formatCredits(credit)}<span className="sr-only"> {t("common.credit")}</span></span>
        </li>
      ))}
    </ul>
  );
}

// Spring and fall are consecutive half-years, starting with spring.
function upcomingTerm() {
  const now = new Date();
  return now.getFullYear() * 2 + (now.getMonth() < 1 ? 0 : now.getMonth() < 8 ? 1 : 2);
}

type References = Record<string, ItuCurriculum | null | undefined>;

function ReferenceControl({ audit, setReferences }: {
  audit: ProgramAudit;
  setReferences: Dispatch<SetStateAction<References>>;
}) {
  const { language, t } = useLanguage();
  const { id, programCode } = audit.enrollment;
  const reference = useSemesterReference(programCode);
  const value = reference.loading ? undefined : reference.curriculum ?? null;
  useEffect(() => {
    setReferences(previous => previous[id] === value ? previous : { ...previous, [id]: value });
  }, [id, value, setReferences]);

  return (
        <section className={panel + " space-y-3 p-5"}>
          <label className="block font-semibold">{t("graduationPlan.reference")} · {audit.program ? localizedAcademicName(audit.program, language) : audit.curriculum.title}
            <select className={field} disabled={!reference.plans?.length}
              value={reference.selected ?? ""} onChange={event => reference.select(Number(event.target.value))}>
              {!reference.selected && <option value="" disabled>{t("common.select")}</option>}
              {reference.plans?.map(version => (
                <option key={version.id} value={version.id}>{localizedAcademicName(version, language)}</option>
              ))}
            </select>
          </label>
          <p className="text-sm text-slate-600 dark:text-slate-300">{t("graduationPlan.referenceHelp")}</p>
          {reference.unavailable && <p role="alert" className="text-sm text-amber-800 dark:text-amber-200">
            {t("graduationPlan.unavailable")}{" "}
            <button type="button" className="font-semibold underline" onClick={reference.retry}>{t("graduationPlan.retry")}</button>
          </p>}
        </section>
  );
}

const noAdditionalPrograms: ProgramAudit[] = [];

export function PlanView({ audit, additional = noAdditionalPrograms }: { audit: ProgramAudit; additional?: ProgramAudit[] }) {
  const { language, t } = useLanguage();
  const { curriculum } = audit;
  const majors = useMemo(() => [audit, ...additional], [audit, additional]);
  const labels = majors.map((source, index) => index === 0 ? t("academicPrograms.main") :
    additional.length === 1 ? t("academicPrograms.doubleMajor") : source.enrollment.programCode);
  const [references, setReferences] = useState<References>({});
  const loading = majors.some(source => source.curriculum.planType === "cap" && references[source.enrollment.id] === undefined);
  const [assignments, setAssignments] = useState<Partial<Record<string, Season>>>({});
  const [first] = useState(upcomingTerm);
  const current = first - 1;
  const [start, setStart] = useState(first);
  const average = averageLoad(curriculum);
  const [limit, setLimit] = useState(String(average));
  const valid = Number(limit) > 0 && Number.isFinite(Number(limit));
  const plan = useMemo(() => combinedGraduationPlan(majors.map(source => ({
    curriculum: source.curriculum, progress: source.progress, reference: references[source.enrollment.id] ?? undefined,
  })), start % 2 ? "fall" : "spring", Number(limit) || 0, assignments),
  [majors, start, limit, references, assignments]);
  // Keep the current term outside the scheduler, even when planning starts later.
  const timeline = [
    { term: current, planTerm: null },
    ...(!loading && valid ? plan.terms.map((planTerm, index) => ({ term: start + index, planTerm })) : []),
  ];
  const years = new Map<number, typeof timeline>();
  for (const entry of timeline) {
    const year = Math.floor((entry.term - 1) / 2);
    years.set(year, [...(years.get(year) ?? []), entry]);
  }
  // The academic year is named for the fall that starts it.
  const label = (term: number) => {
    const year = Math.floor((term - 1) / 2);
    return `${year}-${year + 1} ${t(term % 2 ? "graduationPlan.fall" : "graduationPlan.spring")}`;
  };

  return (
    <div className="space-y-5 text-slate-950 dark:text-white">
      <section className="flex flex-wrap items-center gap-5 rounded-2xl bg-slate-950 p-5 text-white dark:border dark:border-slate-800 sm:p-6">
        <div className="mr-auto">
          <h2 className="text-xl font-semibold">{majors.map(source => source.program ? localizedAcademicName(source.program, language) : source.curriculum.title).join(" + ")}</h2>
          <p aria-live="polite" className="mt-2 font-medium text-cyan-300">
            {t("graduationPlan.remaining", { count: plan.count })}
            {valid && !loading && !plan.unresolved.length && plan.terms.length > 0 && !plan.remaining.length && <> · {t("graduationPlan.finish")} {label(start + plan.terms.length - 1)}</>}
          </p>
        </div>
        {plan.count > 0 && <>
          <label className="text-sm font-medium">{t("graduationPlan.start")}
            <select className={field} value={start} onChange={event => setStart(Number(event.target.value))}>
              {Array.from({ length: 6 }, (_, index) => first + index).map(term =>
                <option key={term} value={term}>{label(term)}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium">{t("graduationPlan.limit")}
            <input className={field} type="number" min="0" step="any" required value={limit} aria-invalid={!valid}
              onChange={event => setLimit(event.target.value)} />
          </label>
          <button type="button" className="min-h-11 text-sm underline underline-offset-4" onClick={() => setLimit(String(average))}>
            {t("graduationPlan.average")} {formatCredits(average)}
          </button>
        </>}
      </section>
      {additional.length > 0 && <p className="text-sm text-slate-600 dark:text-slate-300">{t("graduationPlan.shared")}</p>}
      <CurriculumWarnings warnings={majors.flatMap(source => source.curriculum.warnings)} />
      {plan.count > 0 && majors.map(source => source.curriculum.planType === "cap" && (
        <ReferenceControl key={source.enrollment.id} audit={source} setReferences={setReferences} />
      ))}
      {!plan.count ? <p className={panel + " p-5"}>{t("graduationPlan.done")}</p> :
        loading ? <p role="status">{t("common.loading")}</p> :
        !valid ? <p role="alert">{t("graduationPlan.invalid")}</p> : <>
          {plan.manual.length > 0 && <section className={panel}>
            <div className="bg-slate-100 p-5 dark:bg-slate-800">
              <h3 className="font-semibold">{t("graduationPlan.manual", { count: plan.unresolved.length })}</h3>
              <p className="mt-1 text-sm">{t("graduationPlan.manualHelp")}</p>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {plan.manual.map(({ key, programIndexes, item, failed, failedCode, credit }, index) => (
                <label key={key} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm">
                  <span>
                    <span className="font-semibold">{item.kind === "course" ? item.code : (failedCode ?? t("common.elective")) + " · " + (index + 1)}</span>
                    {" "}<ProgramLabels indexes={programIndexes} labels={labels} />
                    {failed && <span className="ml-2 text-amber-700 dark:text-amber-300">{t("graduationPlan.retake")}</span>}
                    <span className="mt-1 block text-slate-600 dark:text-slate-300">
                      {item.kind === "course" ? localizedCourseTitle(item, language) : localizedElectiveTitle(item, language)} · {formatCredits(credit)} {t("common.credit")}
                    </span>
                  </span>
                  <select className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 dark:border-slate-600 dark:bg-slate-900"
                    value={assignments[key] ?? ""} onChange={event => {
                      const season = event.target.value;
                      setAssignments(previous => ({ ...previous, [key]: season === "fall" || season === "spring" ? season : undefined }));
                    }}>
                    <option value="">{t("graduationPlan.unassigned")}</option>
                    <option value="fall">{t("graduationPlan.fall")}</option>
                    <option value="spring">{t("graduationPlan.spring")}</option>
                  </select>
                </label>
              ))}
            </div>
          </section>}
          {plan.remaining.length > 0 && <section className={panel}>
            <div className="bg-amber-50 p-5 text-amber-950 dark:bg-amber-950 dark:text-amber-100">
              <h3 className="font-semibold">{t("graduationPlan.review")}</h3>
              <p className="mt-1 text-sm">{t("graduationPlan.reviewHelp")}</p>
            </div>
            <Requirements labels={labels} entries={plan.remaining} />
          </section>}
        </>}
      {Array.from(years, ([year, terms]) => (
        <div key={year} className="grid items-start gap-5 lg:grid-cols-2">
          {terms.map(({ term, planTerm }) => (
            <section className={`${panel} ${term % 2 ? "lg:col-start-1" : "lg:col-start-2"}`} key={term}>
              <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4 dark:border-slate-700">
                <h3 className="flex items-center gap-3 text-lg font-semibold">
                  <span aria-hidden className={`size-3 rounded-full ${term % 2 ? "bg-orange-400" : "bg-teal-500"}`} />
                  {label(term)}
                </h3>
                {planTerm ? (
                  <span className="text-sm font-semibold tabular-nums">{formatCredits(planTerm.credits)} / {formatCredits(Number(limit))} {t("common.credit")}</span>
                ) : (
                  <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-800 dark:bg-blue-950 dark:text-blue-200">{t("semesters.current")}</span>
                )}
              </header>
              {planTerm ? (
                planTerm.entries.length ? <Requirements labels={labels} entries={planTerm.entries} /> : <p className="p-5 text-sm">{t("graduationPlan.empty")}</p>
              ) : <div aria-hidden="true" className="h-14" />}
            </section>
          ))}
        </div>
      ))}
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
