import { courseLanguageVariants, normalizeCourseCode } from "@/lib/itu/courseCode.mjs";
import type { ItuCurriculum, ItuCurriculumItem, ItuCoursePrerequisite } from "@/lib/itu/curriculum/types";
import { evaluatePrerequisiteExpression } from "./eligibility";
import { progressForRequirement, requirementCredit, resolvedCourseProgress } from "./graduation";
import type { CourseProgress, CurriculumProgress } from "./types";

export type Season = "fall" | "spring";
const bothTerms = new Set(["MAT 103", "MAT 104", "FIZ 101", "FIZ 102", "KIM 101", "KIM 111"]);

function flexible(item: ItuCurriculumItem) {
  return item.kind === "course" && courseLanguageVariants(item.code).some(code => bothTerms.has(code));
}

export function offeredIn(item: ItuCurriculumItem, season: Season, semester = item.semester) {
  return flexible(item) || (semester > 0 && semester <= 8 && semester % 2 === (season === "fall" ? 1 : 0));
}

export type SemesterReference = {
  curriculum?: ItuCurriculum;
  assignments?: Partial<Record<string, Season>>;
};

function referenceSemesters(reference?: ItuCurriculum) {
  const semesters = new Map<string, number | null>();
  for (const section of reference?.semesters ?? []) {
    for (const item of section.items) {
      if (item.kind !== "course") continue;
      const code = normalizeCourseCode(item.code);
      const semester = section.semester;
      const ambiguous = semesters.has(code) && semesters.get(code) !== semester;
      semesters.set(code, ambiguous || semester < 1 || semester > 8 ? null : semester);
    }
  }
  return (item: ItuCurriculumItem) => {
    if (item.kind === "course") {
      for (const code of courseLanguageVariants(item.code)) {
        if (semesters.has(code)) return semesters.get(code);
      }
    }
    return null;
  };
}

export function averageLoad(curriculum: ItuCurriculum) {
  const items = curriculum.semesters.flatMap(section => section.items);
  const credits = curriculum.totalCredit ?? items.reduce((sum, item) => sum + (requirementCredit(item) ?? 0), 0);
  return Math.ceil(credits / Math.max(1, curriculum.semesters.length) * 100) / 100;
}

export type PlanEntry = {
  key: string;
  programIndexes: number[];
  rules: ItuCoursePrerequisite[];
  item: ItuCurriculumItem;
  credit: number | null;
  failed: boolean;
  failedCode?: string;
  semester: number | null;
};

type Term = { season: Season; entries: PlanEntry[]; credits: number };

export function graduationPlan(curriculum: ItuCurriculum, progress: CurriculumProgress, start: Season, limit: number, reference: SemesterReference = {}) {
  return combinedGraduationPlan([{ curriculum, progress, reference: reference.curriculum }], start, limit, reference.assignments);
}

type Program = {
  curriculum: ItuCurriculum;
  progress: CurriculumProgress;
  reference?: ItuCurriculum;
};

type Requirement = {
  item: ItuCurriculumItem;
  programIndex: number;
  semester: number | null;
  match: ReturnType<typeof progressForRequirement>;
};

function groupRequirements(programs: Program[]) {
  const groups: Requirement[][] = [];
  const byCode = new Map<string, Requirement[][]>();
  const projected: Record<string, CourseProgress> = {};
  programs.forEach(({ curriculum, progress, reference }, programIndex) => {
    const lookup = referenceSemesters(reference);
    for (const [code, result] of Object.entries(resolvedCourseProgress(curriculum, progress))) {
      if (result.state !== "passed") continue;
      for (const variant of courseLanguageVariants(code)) {
        if (!projected[variant] || result.source === "transcript") projected[variant] = result;
      }
    }
    for (const item of curriculum.semesters.flatMap(section => section.items)) {
      const match = progressForRequirement(item, progress, curriculum);
      const semester = curriculum.planType === "cap" ? lookup(item) ?? null : item.semester;
      const requirement = { item, match, semester, programIndex };
      // A generic elective slot has no course identity. Preserve every slot,
      // as well as repeated requirements within the same curriculum.
      if (item.kind === "elective-slot") {
        groups.push([requirement]);
        continue;
      }
      const code = courseLanguageVariants(item.code).sort()[0];
      const candidates = byCode.get(code) ?? [];
      const shared = candidates.find(group => group.every(source => source.programIndex !== programIndex));
      if (shared) shared.push(requirement);
      else {
        const group = [requirement];
        groups.push(group);
        candidates.push(group);
        byCode.set(code, candidates);
      }
    }
  });
  return { groups, projected };
}

export function combinedGraduationPlan(
  programs: Program[], start: Season, limit: number, assignments: SemesterReference["assignments"] = {},
) {
  const { groups, projected } = groupRequirements(programs);
  const manual: PlanEntry[] = [];
  let earned = 0;
  let remaining: PlanEntry[] = [];
  for (const group of groups) {
    const { item, programIndex } = group[0];
    const key = programs.length === 1 ? item.id : `${programIndex}:${item.id}`;
    const credits = group.map(source => requirementCredit(source.item)).filter(value => value !== null);
    const credit = credits.length ? Math.max(...credits) : null;
    if (group.some(source => source.match?.course.state === "passed")) {
      earned += credit ?? 0;
      continue;
    }
    const failed = group.find(source => source.match?.course.state === "failed")?.match;
    const semesters = group.map(source => source.semester).filter(value => value !== null);
    const consistent = semesters.length && semesters.every(value => value % 2 === semesters[0] % 2);
    const semester = consistent ? Math.min(...semesters) : null;
    const rules = group.flatMap(source => {
      if (source.item.kind !== "course") return [];
      const { prerequisites } = programs[source.programIndex].curriculum;
      const rule = courseLanguageVariants(source.item.code).map(code => prerequisites[code]).find(Boolean);
      return rule ? [rule] : [];
    });
    const entry = {
      key, item, credit, semester, rules, failed: Boolean(failed), failedCode: failed?.code,
      programIndexes: group.map(source => source.programIndex),
    };
    if (semester === null && !flexible(item)) {
      manual.push(entry);
      if (!assignments[key]) continue;
    }
    remaining.push(entry);
  }
  remaining.sort((a, b) => Number(b.failed) - Number(a.failed) || (a.semester ?? 99) - (b.semester ?? 99));
  const unresolved = manual.filter(entry => !assignments[entry.key]);
  const count = remaining.length + unresolved.length;
  const terms: Term[] = [];
  let season = start;
  // Two consecutive empty terms exhaust both offering seasons with identical progress.
  while (remaining.length) {
    const term: Term = { season, entries: [], credits: 0 };
    remaining = remaining.filter(entry => {
      const { item, credit } = entry;
      if (credit === null || term.credits + credit > limit) return true;
      if (entry.semester === null) {
        if (!flexible(item) && assignments[entry.key] !== season) return true;
      } else if (!offeredIn(item, season, entry.semester)) return true;
      for (const rule of entry.rules) {
        if (rule.minimumCredits !== undefined && earned < rule.minimumCredits) return true;
        if (rule.expression && evaluatePrerequisiteExpression(rule.expression, projected) !== "satisfied") return true;
      }
      term.entries.push(entry);
      term.credits += credit;
      return false;
    });
    if (!term.entries.length && terms.at(-1)?.entries.length === 0) {
      terms.pop();
      break;
    }
    terms.push(term);
    // Assume future grades meet required minima, only after the whole term ends.
    for (const { item } of term.entries) {
      if (item.kind !== "course") continue;
      for (const code of courseLanguageVariants(item.code)) projected[code] = { state: "passed", grade: "AA" };
    }
    earned += term.credits;
    season = season === "fall" ? "spring" : "fall";
  }
  return { terms, remaining, manual, unresolved, count };
}
