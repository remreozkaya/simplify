import { evaluateProgramEligibility } from "@/lib/program-restrictions/eligibility";
import { satisfiesConstraints } from "@/lib/schedule/constraints";
import {
  hasMeetingConflicts,
  sectionConflicts,
} from "@/lib/schedule/conflicts";
import { calculateScheduleMetrics } from "@/lib/schedule/metrics";
import {
  DEFAULT_SCHEDULE_WEIGHTS,
  rankSchedules,
  scoreSchedule,
} from "@/lib/schedule/scoring";
import type {
  GeneratedCourseSelection,
  GeneratedMeeting,
  GeneratedSchedule,
  GenerateScheduleOptions,
  GenerateScheduleResult,
  GeneratorCourse,
} from "@/lib/schedule/types";

export const MAX_GENERATED_SCHEDULES = 500;
const MAX_GENERATION_VISITED_NODES = 250_000;
export const LARGE_SEARCH_SPACE_THRESHOLD = 50_000;

type Section = GeneratorCourse["sections"][number];
type Eligibility = NonNullable<GeneratedCourseSelection["programEligibility"]>;

type IndexedSelection = GeneratedCourseSelection & {
  courseIndex: number;
};

export function calculateCombinationCount(
  courses: readonly GeneratorCourse[],
): number {
  return courses.reduce((count, course) => {
    const sectionCount = course.pinnedSectionId
      ? course.sections.some((section) => section.id === course.pinnedSectionId)
        ? 1
        : 0
      : course.sections.length;

    if (count > Number.MAX_SAFE_INTEGER / Math.max(1, sectionCount)) {
      return Number.MAX_SAFE_INTEGER;
    }

    return count * sectionCount;
  }, 1);
}

function searchConflictFreeSchedules(
  courses: readonly GeneratorCourse[],
  options: GenerateScheduleOptions,
  eligibility?: ReadonlyMap<Section, Eligibility>,
): GenerateScheduleResult {
  if (courses.length === 0) {
    return {
      schedules: [],
      truncated: false,
      visitedNodes: 0,
      searchLimitReached: false,
    };
  }

  const maxResults = Math.max(
    1,
    Math.floor(options.maxResults ?? MAX_GENERATED_SCHEDULES),
  );
  const stopAfterFirst = options.stopAfterFirst ?? false;
  const weights = options.weights ?? DEFAULT_SCHEDULE_WEIGHTS;
  const maxVisitedNodes = Math.max(
    1,
    Math.floor(options.maxVisitedNodes ?? MAX_GENERATION_VISITED_NODES),
  );

  const searchableCourses = courses
    .map((course, courseIndex) => ({
      course,
      courseIndex,
      sections: [...course.sections].sort((first, second) =>
        Number(eligibility?.get(first) === "unknown") - Number(eligibility?.get(second) === "unknown") ||
        first.crn.localeCompare(second.crn, undefined, { numeric: true }) || first.id.localeCompare(second.id),
      ),
    }))
    .sort(
      (first, second) =>
        first.sections.length - second.sections.length ||
        first.courseIndex - second.courseIndex,
    );

  if (searchableCourses.some((course) => course.sections.length === 0)) {
    return {
      schedules: [],
      truncated: false,
      visitedNodes: 0,
      searchLimitReached: false,
    };
  }

  const schedules: GeneratedSchedule[] = [];
  let visitedNodes = 0;
  let truncated = false;
  let searchLimitReached = false;
  let foundFirst = false;

  function visit(
    index: number,
    selections: IndexedSelection[],
    meetings: GeneratedMeeting[],
  ): void {
    if (truncated || searchLimitReached || foundFirst) {
      return;
    }

    if (visitedNodes >= maxVisitedNodes) {
      searchLimitReached = true;
      return;
    }

    visitedNodes += 1;

    if (index === searchableCourses.length) {
      // Defense in depth: even though every section is checked while it is
      // added, never publish an assignment that fails the complete-set check.
      if (hasMeetingConflicts(meetings)) {
        return;
      }
      const orderedSelections = [...selections]
        .sort((first, second) => first.courseIndex - second.courseIndex)
        .map((selection) => ({
          branchCode: selection.branchCode,
          courseId: selection.courseId,
          courseCode: selection.courseCode,
          sectionId: selection.sectionId,
          crn: selection.crn,
          ...(selection.programEligibility ? { programEligibility: selection.programEligibility } : {}),
        }));
      const metrics = calculateScheduleMetrics(meetings);

      schedules.push({
        id: orderedSelections
          .map(
            (selection) =>
              `${selection.branchCode}:${selection.courseId}:${selection.crn}`,
          )
          .join("|"),
        selections: orderedSelections,
        meetings: [...meetings],
        conflictCount: 0,
        totalConflictMinutes: 0,
        metrics,
        ...(options.programMemberships?.length ? { unknownRestrictionCount: orderedSelections.filter((selection) => selection.programEligibility === "unknown").length } : {}),
        score: scoreSchedule(metrics, weights),
      });

      if (stopAfterFirst) {
        foundFirst = true;
        return;
      }

      if (schedules.length > maxResults) {
        truncated = true;
      }

      return;
    }

    const { course, courseIndex, sections } = searchableCourses[index];

    for (const section of sections) {
      if (sectionConflicts(section.meetings, meetings)) {
        continue;
      }

      const selection: IndexedSelection = {
        courseIndex,
        branchCode: course.branchCode,
        courseId: course.courseId,
        courseCode: course.courseCode,
        sectionId: section.id,
        crn: section.crn,
        ...(eligibility ? { programEligibility: eligibility.get(section) } : {}),
      };
      const sectionMeetings: GeneratedMeeting[] = section.meetings.map(
        (meeting) => ({
          ...meeting,
          branchCode: course.branchCode,
          courseId: course.courseId,
          courseCode: course.courseCode,
          courseTitle: course.courseTitle,
          sectionId: section.id,
          crn: section.crn,
          instructor: section.instructor,
          teachingMethod: section.teachingMethod,
          capacity: section.capacity,
          enrolled: section.enrolled,
          majorRestriction: section.majorRestriction,
          programRestriction: section.programRestriction,
          semester: section.semester,
        }),
      );

      visit(
        index + 1,
        [...selections, selection],
        [...meetings, ...sectionMeetings],
      );

      if (truncated || searchLimitReached || foundFirst) {
        return;
      }
    }
  }

  visit(0, [], []);

  return {
    schedules: rankSchedules(schedules).slice(0, maxResults),
    truncated,
    visitedNodes,
    searchLimitReached,
  };
}

/** First search verified sections; unknown sections are an explicit fallback. */
export function generateConflictFreeSchedules(
  courses: readonly GeneratorCourse[],
  options: GenerateScheduleOptions = {},
): GenerateScheduleResult {
  const memberships = options.programMemberships ?? [];
  const constraints = options.constraints ?? { excludedDays: [] };
  const eligibility = new Map<Section, Eligibility>();
  const restrictionBlockedCourses: string[] = [];
  let hasUnknown = false;
  const allowed = courses.map(course => {
    const considered = course.sections.filter(section =>
      !course.pinnedSectionId || section.id === course.pinnedSectionId);
    const permitted = considered.filter(section => {
      if (!memberships.length) return true;
      const { status } = evaluateProgramEligibility(section.programRestriction ?? section.majorRestriction, memberships);
      eligibility.set(section, status);
      return status !== "ineligible";
    });
    if (considered.length && !permitted.length) restrictionBlockedCourses.push(course.courseCode);
    const sections = permitted.filter(section =>
      section.meetings.length > 0 && satisfiesConstraints(section.meetings, constraints));
    if (sections.some(section => eligibility.get(section) === "unknown")) hasUnknown = true;
    return { ...course, sections };
  });
  if (!memberships.length) return searchConflictFreeSchedules(allowed, options);
  if (restrictionBlockedCourses.length) return { schedules: [], truncated: false, visitedNodes: 0, restrictionBlockedCourses };
  const verified = hasUnknown ? allowed.map(course => ({
    ...course, sections: course.sections.filter(section => eligibility.get(section) === "eligible"),
  })) : allowed;
  const preferred = searchConflictFreeSchedules(verified, options, eligibility);
  if (!hasUnknown || preferred.schedules.length || preferred.searchLimitReached || preferred.truncated) {
    return { ...preferred, restrictionBlockedCourses };
  }
  const remainingNodes = (options.maxVisitedNodes ?? MAX_GENERATION_VISITED_NODES) - preferred.visitedNodes;
  if (remainingNodes <= 0) return { ...preferred, searchLimitReached: true, restrictionBlockedCourses };
  const fallback = searchConflictFreeSchedules(allowed, { ...options, maxVisitedNodes: remainingNodes }, eligibility);
  return { ...fallback, visitedNodes: preferred.visitedNodes + fallback.visitedNodes, restrictionBlockedCourses };
}

export function generateSchedules(
  courses: readonly GeneratorCourse[],
  options: GenerateScheduleOptions = {},
): GenerateScheduleResult {
  const conflictFreeResult = generateConflictFreeSchedules(courses, options);
  return {
    ...conflictFreeResult,
    schedules: conflictFreeResult.schedules.filter(
      (schedule) => schedule.conflictCount === 0 && !hasMeetingConflicts(schedule.meetings),
    ),
    usedConflictFallback: false,
  };
}
