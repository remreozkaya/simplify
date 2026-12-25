"use client";

import CurriculumWarnings from "@/components/curriculum/CurriculumWarnings";

import OptionalHelp from "@/components/OptionalHelp";
import ProfilePrompt from "@/components/profile/ProfilePrompt";
import { useState } from "react";

import ProgramTabs, {
  programPanelId,
  programTabId,
} from "@/components/curriculum/ProgramTabs";
import {
  applyTranscriptImport,
  calculateProgramGpa,
  curriculumTotals,
  progressForRequirement,
  requirementCredit,
  type CourseMatchIssue,
} from "@/lib/curriculum/graduation";
import {
  emptyProgress,
  persistCurriculumProgress,
  resetAllCurriculumProgress,
} from "@/lib/curriculum/progress";
import {
  calculateEarnedCredits,
  calculateGpa,
  parseTranscriptMarkdown,
  type TranscriptParseResult,
} from "@/lib/curriculum/transcript";
import {
  mergeTranscriptCourses,
  persistSharedTranscript,
  transcriptParseResult,
} from "@/lib/curriculum/transcriptStore";
import type { TranscriptCourseRecord } from "@/lib/curriculum/types";
import { useProgramAudits, withoutTranscriptCopy, type ProgramAudit } from "./useProgramAudits";
import { useLanguage } from "@/lib/i18n/client";
import {
  formatCredits,
  formatNumber,
  localizedAcademicName,
  localizedCourseTitle,
  localizedElectiveTitle,
  localizedCurriculumSection,
  localizeRuntimeMessage,
} from "@/lib/i18n";

type ImportReport = {
  parsed: TranscriptParseResult;
  matched: TranscriptCourseRecord[];
  unmatched: CourseMatchIssue[];
  ambiguous: CourseMatchIssue[];
};

function StatusIcon({ complete }: { complete: boolean }) {
  const { t } = useLanguage();
  return (
    <span
      aria-label={t(complete ? "common.completed" : "common.incomplete")}
      className={`inline-grid size-6 place-items-center rounded-full text-sm font-semibold ${complete ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-600"}`}
    >
      {complete ? "✓" : "×"}
    </span>
  );
}

export function ProgramAuditSection({
  audit,
  report,
}: {
  audit: ProgramAudit;
  report?: ImportReport;
}) {
  const { language, t } = useLanguage();
  const value = formatCredits;
  const { curriculum, enrollment, program, progress } = audit;
  const totals = curriculumTotals(curriculum, progress);
  const programGpa = calculateProgramGpa(curriculum, progress);
  const planLabel = localizedAcademicName({ name: curriculum.planTitle, nameTr: enrollment.curriculumPlanNameTr, nameEn: enrollment.curriculumPlanNameEn }, language);
  const periodLabel = curriculum.validityPeriod
    ? localizedAcademicName({ name: curriculum.validityPeriod }, language)
    : "";
  const completion = totals.requiredCourses
    ? Math.min(
        100,
        Math.round((totals.earnedCourses / totals.requiredCourses) * 100),
      )
    : 0;

  return (
    <article className="space-y-4" aria-labelledby={`audit-${enrollment.id}`}>
      <section className="grid gap-4 rounded-2xl border border-slate-200 bg-slate-950 p-5 text-white shadow-sm md:grid-cols-[1fr_auto]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[.18em] text-cyan-300">
            {t(
              enrollment.type === "main"
                ? "academicPrograms.main"
                : enrollment.type === "double-major"
                  ? "academicPrograms.doubleMajor"
                  : "academicPrograms.minor",
            )}
          </p>
          <h2
            id={`audit-${enrollment.id}`}
            className="mt-1 text-2xl font-semibold"
          >
            {program
              ? localizedAcademicName(program, language)
              : localizedAcademicName({ name: enrollment.programName || curriculum.title }, language)}
          </h2>
          <p className="mt-1 text-sm text-slate-300">
            {localizedAcademicName({ name: enrollment.facultyName }, language)} · {planLabel}
            {periodLabel && !planLabel.includes(periodLabel) ? ` · ${periodLabel}` : ""}
          </p>
        </div>
        <div className="min-w-40 self-center">
          <div className="flex items-center justify-between text-xs font-bold">
            <span>{t("graduationCalculator.completion")}</span>
            <span>{formatNumber(language, completion)}%</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-700">
            <div
              className="h-full rounded-full bg-cyan-400"
              style={{ width: `${completion}%` }}
            />
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div>
            <p className="text-xs font-bold uppercase text-slate-500">
              {t("graduationCalculator.requirements")}
            </p>
            <p className="mt-1 text-2xl font-semibold text-slate-950 dark:text-white">
              {totals.earnedCourses} / {totals.requiredCourses}
            </p>
          </div>
          <div>
            <p className="text-xs font-bold uppercase text-slate-500">
              {t("graduationCalculator.countedCredits")}
            </p>
            <p className="mt-1 text-2xl font-semibold text-slate-950 dark:text-white">
              {value(totals.earnedCredit)} / {value(totals.requiredCredit)}
            </p>
          </div>
          <div>
            <p className="text-xs font-bold uppercase text-slate-500">
              {t("graduationCalculator.englishCredits")}
            </p>
            <p className="mt-1 text-2xl font-semibold text-slate-950 dark:text-white">
              {value(totals.earnedEnglishCredit)} /{" "}
              {value(totals.requiredEnglishCredit)}
            </p>
          </div>
          <div className="xl:text-right">
            <p className="text-xs font-bold uppercase text-slate-500">
              {t("graduationCalculator.programGpa")}
            </p>
            <p className="mt-1 text-2xl font-semibold text-slate-950 dark:text-white">
              {programGpa === null
                ? "—"
                : formatNumber("en", programGpa, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                    useGrouping: false,
                  })}
            </p>
          </div>
        </div>
        <CurriculumWarnings warnings={curriculum.warnings} hidePrerequisiteWarnings />
        {[totals.earnedCredit, totals.requiredCredit, totals.earnedEnglishCredit, totals.requiredEnglishCredit].some(credit => credit === null) ? (
          <p role="status" className="mt-4 text-sm text-amber-800 dark:text-amber-200">
            {t("curriculum.creditUncertainty")}
          </p>
        ) : null}
        {report && (report.unmatched.length || report.ambiguous.length) ? (
          <details className="mt-4 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
            <summary className="cursor-pointer font-bold">
              {t("curriculum.coursesNeedReview", {
                count: report.unmatched.length + report.ambiguous.length,
              })}
            </summary>
            <ul className="mt-2 space-y-1">
              {[...report.unmatched, ...report.ambiguous].map(
                (issue, index) => (
                  <li key={`${issue.record.courseCode}-${index}`}>
                    <strong>{issue.record.courseCode}</strong>:{" "}
                    {localizeRuntimeMessage(language, issue.reason)}
                  </li>
                ),
              )}
            </ul>
          </details>
        ) : null}
      </section>

      {curriculum.semesters.map((semester) => {
        const semesterRows = semester.items.map((item) => ({
          item,
          completed: progressForRequirement(item, progress, curriculum),
        }));
        const passed = semesterRows.filter(
          ({ completed }) => completed?.course.state === "passed",
        );
        const earned = passed.reduce<number | null>(
          (sum, { item }) => {
            const credit = requirementCredit(item);
            return sum === null || credit === null ? null : sum + credit;
          },
          0,
        );
        const required = semesterRows.reduce<number | null>(
          (sum, { item }) => {
            const credit = requirementCredit(item);
            return sum === null || credit === null ? null : sum + credit;
          },
          0,
        );
        return (
          <details
            key={semester.semester}
            open
            className="group/semester overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900"
          >
            <summary className="flex cursor-pointer items-center justify-between gap-3 px-4 py-4 focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-blue-600 sm:px-6">
              <span className="flex items-center gap-2 text-lg font-semibold text-slate-950 dark:text-white">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 16 16"
                  fill="currentColor"
                  className="size-4 shrink-0 group-open/semester:rotate-90"
                >
                  <path d="M5 3 11 8 5 13Z" />
                </svg>
                {(!curriculum.planType || curriculum.planType === "undergraduate" || semester.semester === 99)
                  ? localizedCurriculumSection(language, curriculum.planType, semester.semester)
                  : null}
              </span>
              <span className="text-sm font-bold text-slate-500 dark:text-slate-400">
                {passed.length}/{semester.items.length} ·{" "}
                {t("curriculum.creditsSummary", {
                  earned: value(earned),
                  required: value(required),
                })}
              </span>
            </summary>
            <div
              role="region"
              tabIndex={0}
              aria-label={`${localizedCurriculumSection(language, curriculum.planType, semester.semester)}: ${t("curriculum.courseDetails")}`}
              className="overflow-x-auto border-t border-slate-200 focus-visible:outline-2 focus-visible:outline-blue-600 dark:border-slate-700"
            >
              <table className="w-full min-w-[1080px] border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-100 text-left text-xs uppercase tracking-wide text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {[
                      "graduationCalculator.term",
                      "graduationCalculator.crn",
                      "graduationCalculator.requirement",
                      "graduationCalculator.satisfiedBy",
                      "graduationCalculator.actualCourse",
                      "common.grade",
                      "graduationCalculator.countedCredits",
                      "graduationCalculator.transcriptCredit",
                      "common.status",
                    ].map((heading) => (
                      <th key={heading} className="p-3">
                        {t(heading)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {semesterRows.map(({ item, completed }) => {
                    const isPassed = completed?.course.state === "passed";
                    const equivalent =
                      completed?.satisfaction.satisfactionType ===
                        "equivalence" ||
                      completed?.satisfaction.satisfactionType ===
                        "language-equivalence";
                    const actualCodes =
                      completed?.satisfaction.satisfiedByCourseCodes.join(
                        " + ",
                      ) ?? "";
                    const transcriptCredit =
                      completed?.courses.reduce(
                        (sum, course) =>
                          sum +
                          (course.transcriptCredit ??
                            course.countedCredit ??
                            0),
                        0,
                      ) ?? 0;
                    return (
                      <tr
                        key={item.id}
                        className={`border-t border-slate-200 dark:border-slate-700 ${isPassed ? "bg-emerald-50 dark:bg-emerald-950/30" : "bg-red-50 dark:bg-red-950/30"}`}
                      >
                        <td className="p-3">
                          {completed?.courses
                            .map((course) => course.term)
                            .filter(Boolean)
                            .join(" + ") ?? ""}
                        </td>
                        <td className="p-3">
                          {completed?.courses
                            .map((course) => course.crn)
                            .filter(Boolean)
                            .join(" + ") ?? ""}
                        </td>
                        <td className="p-3">
                          <span className="font-semibold">
                            {item.kind === "course"
                              ? item.code
                              : localizedElectiveTitle(item, language)}
                          </span>
                          {item.kind === "course" ? (
                            <span className="block text-sm text-slate-500">
                              {localizedCourseTitle(item, language)}
                            </span>
                          ) : null}
                        </td>
                        <td className="p-3 font-bold">
                          {actualCodes}
                          {equivalent ? (
                            <span className="ml-2 rounded-full bg-blue-100 px-2 py-1 text-[10px] font-semibold uppercase text-blue-800">
                              {t("graduationCalculator.equivalent")}
                            </span>
                          ) : null}
                        </td>
                        <td className="p-3">
                          {completed?.courses
                            .map((course) => course.courseName)
                            .filter(Boolean)
                            .join(" + ") ?? ""}
                        </td>
                        <td className="p-3 font-bold">
                          {completed?.courses
                            .map((course) => course.grade)
                            .filter(Boolean)
                            .join(" + ") ?? ""}
                        </td>
                        <td className="p-3">
                          {completed ? value(requirementCredit(item)) : ""}
                        </td>
                        <td className="p-3">
                          {completed ? value(transcriptCredit) : ""}
                        </td>
                        <td className="p-3">
                          <StatusIcon complete={isPassed} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </details>
        );
      })}
    </article>
  );
}

export default function GraduationCalculator() {
  const { language, t } = useLanguage();
  const value = formatCredits;
  const { audits, setAudits, activeAudit, setActiveEnrollmentId, sharedTranscript, setSharedTranscript, loading, error } = useProgramAudits("calculator");
  const [input, setInput] = useState("");
  const [reports, setReports] = useState<Record<string, ImportReport>>({});
  const calculated = sharedTranscript.filter((course) => course.calculated);
  const nonCalculated = sharedTranscript.filter((course) => !course.calculated);
  const gpa = calculateGpa(calculated);
  const earnedCredit = calculateEarnedCredits(sharedTranscript);
  const activeId = activeAudit?.enrollment.id ?? "";
  const lastReport = reports[activeId] ?? Object.values(reports)[0];

  function importCourses() {
    if (!audits.length) return;
    const parsed = parseTranscriptMarkdown(input);
    const allRecords = [
      ...parsed.calculatedCourses,
      ...parsed.nonCalculatedCourses,
    ];
    const nextReports: Record<string, ImportReport> = {};
    if (!allRecords.length && parsed.invalidRows.length) {
      audits.forEach((audit) => {
        nextReports[audit.enrollment.id] = {
          parsed,
          matched: [],
          unmatched: [],
          ambiguous: [],
        };
      });
      setReports(nextReports);
      return;
    }
    const mergedTranscript = mergeTranscriptCourses(
      sharedTranscript,
      allRecords,
    );
    const mergedParsed = transcriptParseResult(mergedTranscript);
    const nextAudits = audits.map((audit) => {
      const result = applyTranscriptImport(
        audit.curriculum,
        audit.progress,
        mergedParsed,
      );
      const progress = withoutTranscriptCopy(result.progress);
      persistCurriculumProgress(progress);
      nextReports[audit.enrollment.id] = {
        parsed,
        matched: result.matched,
        unmatched: result.unmatched,
        ambiguous: result.ambiguous,
      };
      return { ...audit, progress };
    });
    persistSharedTranscript(mergedTranscript, parsed.attempts ?? allRecords);
    setSharedTranscript(mergedTranscript);
    setAudits(nextAudits);
    setReports(nextReports);
  }

  function resetImported() {
    if (!window.confirm(t("graduationCalculator.resetConfirm"))) return;
    resetAllCurriculumProgress();
    const nextAudits = audits.map((audit) => ({
      ...audit,
      progress: emptyProgress(audit.progress.planId),
    }));
    persistSharedTranscript([]);
    setSharedTranscript([]);
    setAudits(nextAudits);
    setReports({});
  }

  if (loading)
    return (
      <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800">
        {t("graduationCalculator.loadingPrograms")}
      </div>
    );
  if (error)
    return (
      <div
        role="alert"
        className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
      >
        {localizeRuntimeMessage(language, error, { fallback: true })}
      </div>
    );
  if (!audits.length)
    return <ProfilePrompt tool="graduationCalculator" />;

  const transcriptForm = (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
      <label
        htmlFor="transcript-input"
        className="text-lg font-semibold text-slate-950 dark:text-white"
      >
        {t("graduationCalculator.sharedTranscript")}
      </label>
      <p
        id="transcript-help"
        className="mt-2 text-sm text-slate-600 dark:text-slate-300"
      >
        {t("graduationCalculator.sharedDescription")}
      </p>
      <OptionalHelp summary={t("graduationCalculator.importHelp")}>
        <p>{t("graduationCalculator.importFormat")}</p>
        <p>{t("graduationCalculator.auditHelp")}</p>
      </OptionalHelp>
      <textarea
        id="transcript-input"
        value={input}
        onChange={(event) => setInput(event.target.value)}
        rows={6}
        aria-describedby="transcript-help"
        placeholder={t("graduationCalculator.transcriptPlaceholder")}
        className="mt-4 w-full rounded-xl border border-slate-300 bg-white p-4 font-mono text-sm text-slate-800 shadow-inner focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
      />
      <div className="mt-4 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={importCourses}
          disabled={!input.trim()}
          className="rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {t("graduationCalculator.importCourses")}
        </button>
        <button
          type="button"
          onClick={() => setInput("")}
          className="rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
        >
          {t("graduationCalculator.clearInput")}
        </button>
        <button
          type="button"
          onClick={resetImported}
          disabled={!sharedTranscript.length}
          className="rounded-xl border border-red-300 bg-red-50 px-5 py-3 text-sm font-semibold text-red-800 disabled:opacity-50"
        >
          {t("graduationCalculator.resetImported")}
        </button>
      </div>
      {lastReport ? (
        <div className="mt-5" aria-live="polite">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950">
              <p className="text-xs font-bold uppercase text-slate-500">
                {t("graduationCalculator.parsedCourses")}
              </p>
              <p className="text-2xl font-semibold">
                {lastReport.parsed.calculatedCourses.length +
                  lastReport.parsed.nonCalculatedCourses.length}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950">
              <p className="text-xs font-bold uppercase text-slate-500">
                {t("graduationCalculator.programsEvaluated")}
              </p>
              <p className="text-2xl font-semibold">{audits.length}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950">
              <p className="text-xs font-bold uppercase text-slate-500">
                {t("graduationCalculator.rowsAttention")}
              </p>
              <p className="text-2xl font-semibold">
                {lastReport.parsed.invalidRows.length +
                  lastReport.parsed.duplicateRows.length}
              </p>
            </div>
          </div>
          {lastReport.parsed.invalidRows.length ||
          lastReport.parsed.duplicateRows.length ? (
            <details className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
              <summary className="cursor-pointer font-bold">
                {t("graduationCalculator.reviewRows")}
              </summary>
              <ul className="mt-2 space-y-1">
                {[
                  ...lastReport.parsed.invalidRows,
                  ...lastReport.parsed.duplicateRows,
                ].map((issue, index) => (
                  <li key={`${issue.line}-${index}`}>
                    <strong>
                      {t("common.line")} {issue.line}
                    </strong>
                    : {localizeRuntimeMessage(language, issue.reason)}
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
        </div>
      ) : null}
    </section>
  );

  return (
    <div className="space-y-8">
      {!sharedTranscript.length ? transcriptForm : null}
      {sharedTranscript.length ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950">
              <p className="text-xs font-bold uppercase text-slate-500">
                {t("graduationCalculator.transcriptCourses")}
              </p>
              <p className="text-2xl font-semibold">{sharedTranscript.length}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950">
              <p className="text-xs font-bold uppercase text-slate-500">
                {t("graduationCalculator.transcriptCredits")}
              </p>
              <p className="text-2xl font-semibold">{value(earnedCredit)}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950">
              <p className="text-xs font-bold uppercase text-slate-500">
                {t("graduationCalculator.gpaOnce")}
              </p>
              <p className="text-2xl font-semibold">
                {gpa === null
                  ? "—"
                  : formatNumber("en", gpa, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                      useGrouping: false,
                    })}
              </p>
            </div>
          </div>
        </section>
      ) : null}

      {audits.length > 1 ? (
        <section className="rounded-2xl border border-slate-200 bg-slate-50 p-4 shadow-sm dark:border-slate-800 dark:bg-slate-950 sm:p-5">
          <div className="mb-4">
            <p className="text-xs font-semibold uppercase tracking-[.18em] text-blue-700 dark:text-blue-300">
              {t("curriculum.yourPrograms")}
            </p>
          </div>
          <ProgramTabs
            enrollments={audits.map((audit) => audit.enrollment)}
            activeEnrollmentId={activeId}
            onSelect={setActiveEnrollmentId}
          />
        </section>
      ) : null}

      {activeAudit ? (
        audits.length > 1 ? (
          <div
            role="tabpanel"
            id={programPanelId(activeId)}
            aria-labelledby={programTabId(activeId)}
          >
            <ProgramAuditSection
              key={activeId}
              audit={activeAudit}
              report={reports[activeId]}
            />
          </div>
        ) : (
          <ProgramAuditSection
            key={activeId}
            audit={activeAudit}
            report={reports[activeId]}
          />
        )
      ) : null}

      {nonCalculated.length ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-xl font-semibold">
            {t("graduationCalculator.nonCalculated")}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {t("graduationCalculator.nonCalculatedDescription")}
          </p>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            {nonCalculated.map((course) => (
              <li
                key={`${course.courseCode}-${course.term}`}
                className="rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-950"
              >
                <strong>{course.courseCode}</strong> · {course.courseName}
                <span className="block text-xs text-slate-500">
                  {course.term} · CRN {course.crn} · {course.grade}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {sharedTranscript.length ? transcriptForm : null}
    </div>
  );
}
