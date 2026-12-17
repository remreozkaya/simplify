"use client";

import { academicStorage } from "@/lib/academic/storage";

import CurriculumWarnings, { withoutPrerequisiteWarnings } from "@/components/curriculum/CurriculumWarnings";

import { resolveProgramMemberships } from "@/lib/program-restrictions/eligibility";

import { responseJson } from "@/lib/http/responseJson";

import { recordPlanningMilestone } from "@/lib/planning/checklist";

import OptionalHelp from "@/components/OptionalHelp";
import ProfilePrompt from "@/components/profile/ProfilePrompt";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { useProfile } from "@/components/profile/ProfileProvider";
import { applyTranscriptImport } from "@/lib/curriculum/graduation";
import { groupCurriculum } from "@/lib/curriculum/grouping";
import {
  CURRICULUM_PROGRESS_STORAGE_KEY,
  parseCurriculumProgress,
} from "@/lib/curriculum/progress";
import {
  loadSharedTranscript,
  persistSharedTranscript,
  sharedCourseProgress,
  SHARED_TRANSCRIPT_STORAGE_KEY,
  transcriptParseResult,
} from "@/lib/curriculum/transcriptStore";
import { useItuCourseCatalog } from "@/hooks/useItuCourseCatalog";
import {
  formatCredits,
  localizedAcademicName,
  localizedCourseTitle,
  localizedElectiveTitle,
  localizeRuntimeMessage,
} from "@/lib/i18n";
import { useLanguage } from "@/lib/i18n/client";
import { ITU_OBS_ORIGIN, ITU_PREREQUISITE_DIRECTORY_PATH } from "@/lib/itu/constants";
import type { ItuCurriculum } from "@/lib/itu/curriculum/types";
import {
  courseLanguageVariants,
  normalizeCourseCode,
} from "@/lib/itu/courseCode.mjs";
import { orderedEnrollments } from "@/lib/profile/validation";
import {
  persistGeneratorSession,
} from "@/lib/schedule/session";
import {
  MAX_PLANNER_COURSES,
  MAX_PLANNER_CREDITS,
  buildSemesterPlan,
  semesterPlannerCandidateCodes,
} from "@/lib/semester-planner/planner";
import type {
  PlannerNotice,
  ProgramPriority,
  SemesterCourseCandidate,
  SemesterPlan,
  SemesterPlannerProgram,
} from "@/lib/semester-planner/types";

function branchForCode(code: string) {
  return code.split(" ")[0];
}

function missingCourseCodes(
  candidate: SemesterCourseCandidate,
  creditLabel: string,
) {
  const codes: string[] = [];
  const visit = (
    value: SemesterCourseCandidate["missingPrerequisites"][number],
  ) => {
    if (value.kind === "course")
      codes.push(
        value.minimumGrade
          ? `${value.courseCode} (${value.minimumGrade})`
          : value.courseCode,
      );
    if (value.kind === "all" || value.kind === "one-of")
      value.requirements.forEach(visit);
    if (value.kind === "credits")
      codes.push(`${formatCredits(value.minimumCredits)} ${creditLabel}`);
    if (value.kind === "unknown") codes.push(value.raw);
  };
  candidate.missingPrerequisites.forEach(visit);
  return [...new Set(codes)];
}

export default function SmartSemesterPlanner() {
  const router = useRouter();
  const { profile } = useProfile();
  const { language, t } = useLanguage();
  const enrollments = useMemo(
    () => orderedEnrollments(profile.programEnrollments),
    [profile.programEnrollments],
  );
  const [programs, setPrograms] = useState<SemesterPlannerProgram[]>([]);
  const [loading, setLoading] = useState(enrollments.length > 0);
  const [error, setError] = useState("");
  const [selectedProgramId, setSelectedProgramId] = useState<string | null>(null);
  const [desiredCreditsInput, setDesiredCreditsInput] = useState("");
  const [maxCoursesInput, setMaxCoursesInput] = useState("");
  const [priority, setPriority] = useState<ProgramPriority>("balanced");
  const [request, setRequest] = useState<{
    desiredCredits?: number;
    maxCourses?: number;
    priority: ProgramPriority;
  } | null>(null);
  const [validationError, setValidationError] = useState("");
  const [checkingOfferings, setCheckingOfferings] = useState(false);
  const {
    courseCatalog,
    loadedBranchCodes,
    isLoadingBranches,
    loadBranch,
    error: offeringsError,
  } = useItuCourseCatalog();

  useEffect(() => {
    if (!enrollments.length) return;
    const controller = new AbortController();
    const loadedTranscript = loadSharedTranscript(
      academicStorage.getItem(SHARED_TRANSCRIPT_STORAGE_KEY),
      academicStorage.getItem(CURRICULUM_PROGRESS_STORAGE_KEY),
    );
    const transcript = loadedTranscript.courses;
    if (loadedTranscript.migrated) persistSharedTranscript(transcript);
    void Promise.all(
      enrollments.map(async (enrollment) => {
        const parameters = new URLSearchParams({
          programCode: enrollment.programCode,
          planType: enrollment.planType,
        });
        if (enrollment.primaryProgramCode)
          parameters.set("primaryProgramCode", enrollment.primaryProgramCode);
        const response = await fetch(
          `/api/itu/curriculum/${enrollment.curriculumPlanId}?${parameters.toString()}`,
          { signal: controller.signal },
        );
        const { curriculum: raw } = await responseJson<{
          curriculum: ItuCurriculum;
        }>(response);
        const curriculum = groupCurriculum(raw);
        const stored = parseCurriculumProgress(
          academicStorage.getItem(CURRICULUM_PROGRESS_STORAGE_KEY),
          curriculum.planId,
        );
        const evaluated = transcript.length
          ? applyTranscriptImport(
              curriculum,
              stored,
              transcriptParseResult(transcript),
            ).progress
          : stored;
        return {
          enrollment,
          curriculum,
          progress: { ...evaluated, importedCourses: [] },
          prerequisiteProgress: sharedCourseProgress(transcript),
        };
      }),
    )
      .then((loaded) => {
        if (controller.signal.aborted) return;
        setPrograms(loaded);
        setLoading(false);
        setError("");
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return;
        setError(
          reason instanceof Error
            ? reason.message
            : "Academic programs could not be loaded.",
        );
        setLoading(false);
      });
    return () => controller.abort();
  }, [enrollments]);

  const courseOfferings = useMemo(
    () =>
      courseCatalog.flatMap((branch) =>
        branch.courses.map((course) => ({
          branchCode: branch.facultyCode,
          courseId: course.id,
          courseCode: normalizeCourseCode(course.code),
          courseTitle: course.title,
          sections: course.sections,
        })),
      ),
    [courseCatalog],
  );

  const programsCurrent = JSON.stringify(enrollments) === JSON.stringify(programs.map((program) => program.enrollment));
  const generatedPlan = useMemo<SemesterPlan | null>(() => {
    if (!request || !programsCurrent || !enrollments.length) return null;
    return buildSemesterPlan(programs, {
      desiredCredits: request.desiredCredits,
      maxCourses: request.maxCourses,
      priority: request.priority,
      availabilityMode: "published",
      knownBranchCodes: loadedBranchCodes,
      offeredCourseCodes: new Set(
        courseCatalog.flatMap((branch) =>
          branch.courses.map((course) => normalizeCourseCode(course.code)),
        ),
      ),
      courseOfferings,
      programMemberships: resolveProgramMemberships(profile.programEnrollments),
    });
  }, [request, programs, loadedBranchCodes, courseCatalog, courseOfferings, profile.programEnrollments, programsCurrent, enrollments.length]);

  const selectedProgramIndex = Math.max(0, generatedPlan?.weeklyPrograms.findIndex(
    (program) => program.schedule.id === selectedProgramId,
  ) ?? 0);
  const selectedProgram = generatedPlan?.weeklyPrograms[selectedProgramIndex];
  const plan = generatedPlan ? { ...generatedPlan, ...selectedProgram } : null;
  const visibleNotices = plan?.notices.filter((notice) => notice.kind !== "eligibility-unknown") ?? [];
  const alternativePrograms = generatedPlan?.weeklyPrograms
    .map((program, index) => ({ program, index }))
    .filter(({ program }) => program.schedule.id !== selectedProgram?.schedule.id) ?? [];

  useEffect(() => {
    if (plan?.recommendations.length) recordPlanningMilestone("semester");
  }, [plan?.recommendations.length]);

  async function generateRecommendations() {
    setError("");
    setValidationError("");
    const desiredCredits = desiredCreditsInput.trim() ? Number(desiredCreditsInput) : undefined;
    const maxCourses = maxCoursesInput.trim() ? Number(maxCoursesInput) : undefined;
    if (desiredCredits !== undefined && (
      !Number.isFinite(desiredCredits) ||
      desiredCredits < 0 ||
      desiredCredits > MAX_PLANNER_CREDITS
    )) {
      setValidationError(
        t("semesterPlanner.invalidCredits", { max: formatCredits(MAX_PLANNER_CREDITS) }),
      );
      return;
    }
    if (maxCourses !== undefined && (
      !Number.isInteger(maxCourses) ||
      maxCourses < 0 ||
      maxCourses > MAX_PLANNER_COURSES
    )) {
      setValidationError(
        t("semesterPlanner.invalidMaximumCourses", {
          max: MAX_PLANNER_COURSES,
        }),
      );
      return;
    }
    if (desiredCredits === undefined && !(maxCourses !== undefined && maxCourses > 0)) {
      setValidationError(t("semesterPlanner.missingLimits"));
      return;
    }
    const nextRequest = { desiredCredits, maxCourses, priority };
    setCheckingOfferings(true);
    try {
      const branches = [
        ...new Set(semesterPlannerCandidateCodes(programs).map(branchForCode)),
      ];
      await Promise.all(branches.map((branch) => loadBranch(branch)));
      setSelectedProgramId(null);
      setRequest(nextRequest);
    } catch (reason: unknown) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Course offerings could not be loaded.",
      );
    } finally {
      setCheckingOfferings(false);
    }
  }

  function sendToGenerator() {
    if (!plan?.recommendations.length) return;
    const courses = plan.recommendations.map((recommendation, index) => {
      const constraint = plan.compatibleSectionConstraints.find(
        (value) => value.courseCode === recommendation.code,
      );
      const branchCode =
        constraint?.branchCode ?? branchForCode(recommendation.code);
      const variants = new Set(courseLanguageVariants(recommendation.code));
      const course = courseCatalog
        .find((branch) => branch.facultyCode === branchCode)
        ?.courses.find((candidate) =>
          variants.has(normalizeCourseCode(candidate.code)),
        );
      return {
        id: `semester-plan-${Date.now()}-${index}`,
        branchCode,
        courseId: constraint?.courseId ?? course?.id ?? "",
        courseCode: recommendation.code,
        pinnedSectionId: "",
      };
    });
    const saved = persistGeneratorSession({
      version: 2,
      courses,
      earliestStartTime: "",
      latestEndTime: "",
      excludedDays: [],
      source: "semester-planner",
    });
    if (!saved) {
      setError(t("home.planningStorageError"));
      return;
    }
    router.push("/generator#schedule-generator");
  }

  const number = formatCredits;

  if (enrollments.length > 0 && (loading || isLoadingBranches || (!programsCurrent && !error)))
    return (
      <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-200">
        {t("semesterPlanner.loading")}
      </div>
    );
  if (error)
    return (
      <div
        role="alert"
        className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200"
      >
        {localizeRuntimeMessage(language, error, { fallback: true })}
      </div>
    );
  if (!enrollments.length || !programs.length)
    return <ProfilePrompt tool="semesterPlanner" />;

  return (
    <div className="space-y-6">
      {programs.map((program) => {
        const warnings = withoutPrerequisiteWarnings(program.curriculum.warnings);
        return warnings.length ? (
          <div key={program.enrollment.id} className="space-y-2">
            <p className="text-sm font-semibold">{localizedAcademicName({ name: program.enrollment.programName, nameTr: program.enrollment.programNameTr, nameEn: program.enrollment.programNameEn }, language)}</p>
            <CurriculumWarnings warnings={warnings} />
          </div>
        ) : null;
      })}
      <div className="grid items-start gap-5 xl:grid-cols-[20rem_minmax(0,1fr)]">
        <section className="ui-panel min-w-0 p-5 sm:p-6">
          <h2 className="ui-heading">{t("workspace.goals")}</h2>
          <p className="mt-1 mb-5 text-sm leading-6 text-muted">{t("workspace.goalsHint")}</p>
          <div
            data-testid="planner-config-fields"
            className="grid grid-cols-1 gap-4 sm:grid-cols-3 xl:grid-cols-1"
          >
            <label className="min-w-0 text-sm font-semibold text-foreground">
              {t("semesterPlanner.desiredCredits")}
              <input
                type="text"
                inputMode="decimal"
                placeholder={t("semesterPlanner.optional")}
                value={desiredCreditsInput}
                onChange={(event) => setDesiredCreditsInput(event.target.value)}
                onBlur={() => {
                  const credits = Number(desiredCreditsInput);
                  if (desiredCreditsInput.trim() && Number.isFinite(credits)) {
                    setDesiredCreditsInput(formatCredits(credits));
                  }
                }}
                className="ui-field mt-2 font-normal"
              />
            </label>
            <label className="min-w-0 text-sm font-semibold text-foreground">
              {t("semesterPlanner.maximumCourses")}
              <input
                aria-describedby="planner-max-hint"
                placeholder={t("semesterPlanner.optional")}
                type="number"
                min={0}
                max={MAX_PLANNER_COURSES}
                step={1}
                value={maxCoursesInput}
                onChange={(event) => setMaxCoursesInput(event.target.value)}
                className="ui-field mt-2 font-normal"
              />
              <span
                id="planner-max-hint"
                className="mt-1 block text-xs font-normal text-slate-500"
              >
                {t("semesterPlanner.unlimitedHint")}
              </span>
            </label>
            <label className="min-w-0 text-sm font-semibold text-foreground">
              {t("semesterPlanner.programPriority")}
              <select
                value={priority}
                onChange={(event) =>
                  setPriority(event.target.value as ProgramPriority)
                }
                className="ui-field mt-2 font-normal"
              >
                <option value="balanced">{t("semesterPlanner.balanced")}</option>
                {[
                  ...new Set(enrollments.map((enrollment) => enrollment.type)),
                ].map((type) => (
                  <option key={type} value={type}>
                    {t(
                      type === "main"
                        ? "academicPrograms.main"
                        : type === "double-major"
                          ? "academicPrograms.doubleMajor"
                          : "academicPrograms.minor",
                    )}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => void generateRecommendations()}
              disabled={checkingOfferings}
              className="ui-action w-full sm:w-auto xl:w-full"
            >
              {t(
                checkingOfferings
                  ? "semesterPlanner.checkingOfferings"
                  : "semesterPlanner.generate",
              )}
            </button>
            {validationError ? (
              <p
                role="alert"
                className="text-sm font-semibold text-error"
              >
                {localizeRuntimeMessage(language, validationError)}
              </p>
            ) : null}
          </div>
          {offeringsError ? (
            <p className="mt-3 text-sm text-warning">
              {t("semesterPlanner.offeringsWarning", {
                error: localizeRuntimeMessage(language, offeringsError, { fallback: true }) ?? "",
              })}
            </p>
          ) : null}
        </section>

        <div className="min-w-0 space-y-5">
          {plan ? (
            <>
              <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Summary
                  label={t("semesterPlanner.selectedCredits")}
                  value={number(plan.selectedCredits)}
                  detail={t("semesterPlanner.localCreditsNotEcts", {
                    ects: number(plan.selectedEcts),
                  })}
                />
                <Summary
                  label={t("semesterPlanner.courseCount")}
                  value={String(plan.recommendations.length)}
                  detail={request?.desiredCredits !== undefined
                    ? t("semesterPlanner.targetCount", { credits: number(request.desiredCredits) })
                    : request?.maxCourses ? t("semesterPlanner.targetCourseCount", { count: request.maxCourses }) : undefined}
                />
                <Summary
                  label={t("semesterPlanner.combinedRemaining")}
                  value={number(plan.combinedRemainingCredits)}
                />
                <Summary
                  label={t("semesterPlanner.scheduleStatus")}
                  value={
                    plan.recommendations.length > 0 &&
                    plan.compatibleSectionConstraints.length ===
                      plan.recommendations.length
                      ? t("semesterPlanner.collisionFree")
                      : "—"
                  }
                />
              </section>

              <section className="ui-panel p-4 sm:p-6">
                <h2 className="text-xl font-semibold text-slate-950 dark:text-white">
                  {t("semesterPlanner.programContributions")}
                </h2>
                <div className="mt-4 grid gap-3 grid-cols-[repeat(auto-fit,minmax(min(100%,14rem),1fr))]">
                  {plan.programSummaries.map((summary) => (
                    <div
                      key={summary.enrollmentId}
                      className="rounded-xl bg-subtle p-4"
                    >
                      <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                        {t(
                          summary.enrollmentType === "main"
                            ? "academicPrograms.main"
                            : summary.enrollmentType === "double-major"
                              ? "academicPrograms.doubleMajor"
                              : "academicPrograms.minor",
                        )}
                      </p>
                      <p className="mt-1 font-semibold text-slate-950 dark:text-white">
                        {localizedAcademicName(
                          {
                            name: summary.programName,
                            nameTr: summary.programNameTr,
                            nameEn: summary.programNameEn,
                          },
                          language,
                        )}
                      </p>
                      <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                        {t("semesterPlanner.programContribution", {
                          courses: summary.selectedCourses,
                          credits: number(summary.selectedCredits),
                          remaining: number(summary.remainingCredits),
                        })}
                      </p>
                    </div>
                  ))}
                </div>
              </section>

              {visibleNotices.length ? (
                <section
                  aria-label={t("semesterPlanner.planNotices")}
                  className="space-y-2 rounded-xl border border-warning/30 bg-warning/5 p-4"
                >
                  {visibleNotices.map((notice, index) => (
                    <Notice key={`${notice.kind}-${index}`} notice={notice} />
                  ))}
                </section>
              ) : null}

              <section>
                <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <h2 className="text-2xl font-semibold text-slate-950 dark:text-white">
                      {t("semesterPlanner.recommendations")}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={sendToGenerator}
                    disabled={!plan.recommendations.length}
                    className="ui-action"
                  >
                    {t("semesterPlanner.sendToGenerator")}
                  </button>
                </div>
                {plan.recommendations.length ? (
                  <div className="grid gap-4 xl:grid-cols-2">
                    {plan.recommendations.map((course) => (
                      <CourseCard key={course.code} course={course} />
                    ))}
                  </div>
                ) : (
                  <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-slate-500 dark:border-slate-700">
                    {t(plan.searchLimited ? "semesterPlanner.searchLimited" : "semesterPlanner.noRecommendations")}
                  </div>
                )}
              </section>

              {plan.prerequisiteReviewCourses.length > 0 && (
                <OptionalHelp summary={t("semesterPlanner.prerequisiteReviewCourses", { count: plan.prerequisiteReviewCourses.length })}>
                  <ul className="space-y-1">
                    {plan.prerequisiteReviewCourses.map((course) => (
                      <li key={course.code}>
                        <a
                          href={ITU_OBS_ORIGIN + ITU_PREREQUISITE_DIRECTORY_PATH}
                          target="_blank"
                          rel="noreferrer"
                          className="text-blue-700 underline dark:text-blue-300"
                        >
                          {course.code} · {localizedCourseTitle(course, language)}
                        </a>
                      </li>
                    ))}
                  </ul>
                </OptionalHelp>
              )}

              {alternativePrograms.length ? (
                <details className="ui-panel p-4">
                  <summary className="cursor-pointer font-semibold">
                    {t("semesterPlanner.alternativePrograms", { count: alternativePrograms.length })}
                  </summary>
                  <div className="mt-4 space-y-4">
                    {alternativePrograms.map(({ program, index }) => (
                      <details key={program.schedule.id} className="rounded-xl bg-subtle p-4">
                        <summary className="cursor-pointer font-semibold">
                          {t("semesterPlanner.weeklyProgram", { number: index + 1 })}
                          <span className="ml-3 text-sm font-normal text-slate-600 dark:text-slate-300">
                            {formatCredits(program.selectedCredits)} {t("common.credit")} · {t("semesterPlanner.programCourseCount", { count: program.recommendations.length })}
                          </span>
                          <span className="mt-1 block text-sm font-normal text-slate-500">
                            {program.recommendations.map((course) => course.code).join(" · ")}
                          </span>
                        </summary>
                        <div className="mt-4 space-y-4">
                          <div className="grid gap-3 md:grid-cols-2">
                            {program.recommendations.map((course) => <CourseCard key={course.code} course={course} />)}
                          </div>
                          {program.notices.filter((notice) => notice.kind === "target-shortfall" || notice.kind === "target-overage" || notice.kind === "program-restriction-unknown").map((notice) => <Notice key={notice.kind} notice={notice} />)}
                          <button type="button" onClick={() => setSelectedProgramId(program.schedule.id)} className="ui-action">
                            {t("semesterPlanner.selectProgram")}
                          </button>
                        </div>
                      </details>
                    ))}

                  </div>
                </details>
              ) : null}
            </>
          ) : (
            <section className="ui-panel p-5 sm:p-7">
              <h2 className="ui-heading">{t("workspace.included")}</h2>
              <ul className="mt-4 divide-y divide-divider">
                {programs.map(({ enrollment: item }) => (
                  <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0">
                    <div className="min-w-0 [overflow-wrap:anywhere]">
                      <p className="font-semibold">{localizedAcademicName({ name: item.programName, nameTr: item.programNameTr, nameEn: item.programNameEn }, language)}</p>
                      <p className="mt-1 text-sm text-muted">{localizedAcademicName({ name: item.curriculumPlanName, nameTr: item.curriculumPlanNameTr, nameEn: item.curriculumPlanNameEn }, language)}</p>
                    </div>
                    <span className="rounded-lg bg-selected px-3 py-1 text-sm font-medium text-primary">
                      {t(item.type === "main" ? "academicPrograms.main" : item.type === "minor" ? "academicPrograms.minor" : "academicPrograms.doubleMajor")}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-4 rounded-2xl bg-background px-5 py-8 text-center">
                <h3 className="font-semibold">{t("semesterPlanner.emptyState")}</h3>
                <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">{t("workspace.emptyHint")}</p>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

function Summary({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail?: string;
}) {
  return (
    <div className="ui-panel min-w-0 p-4 first:bg-selected">
      <p className="text-sm font-medium text-muted">
        {label}
      </p>
      <p className="mt-1 text-2xl font-semibold tracking-tight text-primary tabular-nums [overflow-wrap:anywhere]">
        {value}
      </p>
      {detail ? (
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          {detail}
        </p>
      ) : null}
    </div>
  );
}

function Notice({ notice }: { notice: PlannerNotice }) {
  const { t } = useLanguage();
  let parameters: Record<string, string | number> | undefined;
  if ("credits" in notice) parameters = { credits: formatCredits(notice.credits) };
  else if ("count" in notice) parameters = { count: notice.count };
  return (
    <div className="text-sm text-warning">
      {t(
        notice.kind === "search-limited"
          ? "semesterPlanner.searchLimited"
          : notice.kind === "credit-data-unknown"
          ? "curriculum.creditUncertainty"
          : `semesterPlanner.notice_${notice.kind.replaceAll("-", "_")}`,
        parameters,
      )}
    </div>
  );
}

function CourseCard({ course }: { course: SemesterCourseCandidate }) {
  const { language, t } = useLanguage();
  const contributions = course.contributions.map(
    (value) =>
      `${localizedAcademicName({ name: value.programName, nameTr: value.programNameTr, nameEn: value.programNameEn }, language)}: ${value.requirementKind === "compulsory" ? value.requirementName : localizedElectiveTitle({ name: value.requirementName, nameTr: value.requirementNameTr, nameEn: value.requirementNameEn }, language)}`,
  );
  const missing = missingCourseCodes(course, t("common.credit"));
  const explanation =
    course.contributions.length > 1 &&
    course.contributions.every((value) => value.directRequirement)
      ? t("semesterPlanner.reasonShared", {
          count: course.contributions.length,
        })
      : course.immediateUnlocks.length
        ? t("semesterPlanner.reasonUnlocks", {
            count: course.immediateUnlocks.length,
          })
        : course.contributions.some(
              (value) => value.requirementKind === "compulsory",
            )
          ? t("semesterPlanner.reasonCompulsory")
          : t("semesterPlanner.reasonElective");
  return (
    <article className="ui-panel min-w-0 p-5 [overflow-wrap:anywhere]">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="w-fit rounded-lg bg-course-sea px-2 py-1 font-mono text-xs font-semibold text-foreground">
            {course.code}
          </p>
          <h3 className="mt-1 text-lg font-semibold text-slate-950 dark:text-white">
            {localizedCourseTitle(
              {
                name: course.title,
                nameTr: course.titleTr,
                nameEn: course.titleEn,
              },
              language,
            )}
          </h3>
        </div>
        <div className="shrink-0 text-right tabular-nums">
          <p className="text-lg font-semibold">
            {formatCredits(course.credits)}
          </p>
          <p className="text-xs text-slate-500">
            {t("common.credit")} · {formatCredits(course.ects)}{" "}
            {t("curriculum.ects")}
          </p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {course.contributions.map((value) => (
          <span
            key={`${value.enrollmentId}-${value.requirementId}`}
            className="rounded-lg bg-selected px-2 py-1 text-xs font-medium text-primary"
          >
            {t(
              value.enrollmentType === "main"
                ? "academicPrograms.main"
                : value.enrollmentType === "double-major"
                  ? "academicPrograms.doubleMajor"
                  : "academicPrograms.minor",
            )}
          </span>
        ))}
      </div>
      {course.programEligibility === "unknown" ? (
        <p className="mt-2 text-sm text-warning">
          {t("semesterPlanner.notice_program_restriction_unknown")}
        </p>
      ) : null}
      {course.eligibility !== "confirmed" ? (
        <p className="mt-2 text-sm text-warning">
          {t(`semesterPlanner.eligibility_${course.eligibility}`)}
        </p>
      ) : null}
      {course.availability !== "available" ? (
        <p className="mt-2 text-sm text-warning">
          {t(`semesterPlanner.availability_${course.availability}`)}
        </p>
      ) : null}
      {missing.length ? (
        <p className="mt-2 text-sm text-warning">
          {t(
            course.eligibility === "conditional"
              ? "semesterPlanner.conditionalOn"
              : "semesterPlanner.rulesNeedReview",
            { courses: missing.join(", ") },
          )}
        </p>
      ) : null}
      <OptionalHelp summary={t("semesterPlanner.whyCourse")}>
        <p>{explanation}</p>
        <ul className="list-disc space-y-1 pl-5">
          {contributions.map((value, index) => (
            <li key={`${value}-${index}`}>{value}</li>
          ))}
          {course.immediateUnlocks.length ? (
            <li>
              {t("semesterPlanner.immediateUnlocks", {
                courses: course.immediateUnlocks.join(", "),
              })}
            </li>
          ) : null}
          {course.downstreamUnlocks.length ? (
            <li>
              {t("semesterPlanner.downstreamUnlocks", {
                courses: course.downstreamUnlocks.join(", "),
              })}
            </li>
          ) : null}
        </ul>
      </OptionalHelp>
    </article>
  );
}
