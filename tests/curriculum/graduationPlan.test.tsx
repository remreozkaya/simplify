import { readFileSync } from "node:fs";
import { defaultReferenceId } from "@/components/curriculum/useSemesterReference";
import { getCurriculumPlans } from "@/lib/itu/curriculum/services/getCurriculumPlans";
import { parseNumericOptions } from "@/lib/itu/curriculum/parsers/numbers";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { translate } from "@/lib/i18n";
import { academicStorage } from "@/lib/academic/storage";
import { emptyProgress } from "@/lib/curriculum/progress";
import { averageLoad, combinedGraduationPlan, graduationPlan, offeredIn } from "@/lib/curriculum/graduationPlan";
import type { ItuCurriculum, ItuCurriculumItem } from "@/lib/itu/curriculum/types";
import { PlanView } from "@/components/curriculum/GraduationPlan";

const state = vi.hoisted(() => ({ language: "en" as "tr" | "en" }));
vi.mock("@/lib/i18n/client", () => ({
  useLanguage: () => ({ language: state.language, t: (key: string, values?: Record<string, number>) => translate(state.language, key, values) }),
}));

function course(code: string, semester: number, credit = 3): ItuCurriculumItem {
  return { kind: "course", id: code, code, semester, title: code, requirementType: "compulsory", creditOptions: [credit], ectsOptions: [5] };
}

function curriculum(...items: ItuCurriculumItem[]): ItuCurriculum {
  return {
    planId: 1, programCode: "TEST", title: "Test", planTitle: "Test",
    semesters: [...new Set(items.map(item => item.semester))].map(semester => ({ semester, items: items.filter(item => item.semester === semester) })),
    prerequisites: {}, equivalenceRules: [], prerequisiteBranchesLoaded: [], prerequisiteDataAvailable: true, warnings: [], fetchedAt: "",
  };
}

it("applies parity to all eight semesters and exempts only the named lectures", () => {
  for (let semester = 1; semester <= 8; semester++) {
    const item = course("ABC 123", semester);
    expect(offeredIn(item, "fall")).toBe(Boolean(semester % 2));
    expect(offeredIn(item, "spring")).toBe(!(semester % 2));
  }
  for (const code of ["MAT103", "MAT 104E", "FIZ101E", "FIZ 102", "KIM 101E", "KIM111"]) {
    expect(offeredIn(course(code, 1), "spring")).toBe(true);
    expect(offeredIn(course(code, 2), "fall")).toBe(true);
  }
  for (const code of ["KIM 101EL", "KIM 111L", "FIZ 101L", "KIM 102"]) {
    expect(offeredIn(course(code, 1), "spring")).toBe(false);
  }
});

it("excludes passed variants, prioritizes retakes and preserves empty seasons", () => {
  const data = curriculum(course("ABC 101", 1), course("ABC 102E", 2, 4), course("ABC 301", 5));
  const progress = emptyProgress(1);
  progress.courses = { "ABC 102": { state: "passed" }, "ABC 301": { state: "failed" } };
  expect(averageLoad(data)).toBe(3.34);
  const plan = graduationPlan(data, progress, "spring", averageLoad(data));
  expect(plan.terms.map(term => term.entries.map(entry => entry.item.id))).toEqual([[], ["ABC 301"], [], ["ABC 101"]]);
  expect(plan.terms[1].entries[0].failed).toBe(true);
  expect(plan.remaining).toEqual([]);
  expect(graduationPlan(data, progress, "fall", 6).terms).toHaveLength(1);
});

it("projects prerequisite grades and credits only after a term, without changing grades", () => {
  const data = curriculum(course("MAT 103E", 1), course("MAT 104", 2), course("ABC 201", 3));
  data.prerequisites["MAT 104"] = { courseCode: "MAT 104", expression: { kind: "course", courseCode: "MAT 103", minimumGrade: "CC" } };
  data.prerequisites["ABC 201"] = { courseCode: "ABC 201", minimumCredits: 6 };
  const progress = emptyProgress(1);
  expect(graduationPlan(data, progress, "fall", 12).terms.map(term => term.credits)).toEqual([3, 3, 3]);
  expect(progress.courses).toEqual({});
  expect(graduationPlan(data, progress, "fall", 2).remaining).toHaveLength(3);
  progress.courses["MAT 103"] = { state: "passed", grade: "DD" };
  expect(graduationPlan(data, progress, "fall", 12).remaining).toHaveLength(2);
});

it("allocates a passed elective only once and schedules the remaining slot at minimum credit", () => {
  function slot(id: string): ItuCurriculumItem {
    return {
      id, kind: "elective-slot", semester: 2, title: "Choice", creditOptions: [2, 3], ectsOptions: [],
      courses: [{ code: "ABC 101", title: "A", creditOptions: [3], ectsOptions: [] }],
    };
  }
  const data = curriculum(slot("a"), slot("b"));
  const progress = emptyProgress(1);
  progress.courses["ABC 101"] = { state: "passed" };
  expect(graduationPlan(data, progress, "spring", 3).terms.map(term => term.credits)).toEqual([2]);
});

it.each(["en", "tr"] as const)("renders the remaining plan in %s", language => {
  state.language = language;
  const progress = emptyProgress(1);
  progress.courses = { "ABC 102": { state: "passed" }, "ABC 101": { state: "failed" } };
  const html = renderToStaticMarkup(createElement(PlanView, { audit: {
    curriculum: curriculum(course("ABC 101", 1), course("ABC 102", 2)), progress, program: null,
    enrollment: { id: "main", type: "main", facultyId: "science", facultyName: "Science", educationLevel: "undergraduate", planType: "undergraduate", programCode: "TEST", programName: "Test", curriculumPlanId: 1, curriculumPlanName: "Test" },
  }}));
  expect(html).toContain("ABC 101");
  expect(html).not.toContain("ABC 102");
  expect(html).toContain(language === "en" ? "Retake" : "Tekrar");
  expect(html).not.toContain("graduationPlan.");
});

it.each([[5, ["2", "1", "2"]], [11, ["1", "2", "1", "2"]]] as const)(
  "keeps fall left and spring right for a plan opened in month index %i",
  (month, columns) => {
    vi.useFakeTimers();
    const read = vi.spyOn(academicStorage, "getItem").mockReturnValue(JSON.stringify({
      version: 1, courses: [{ courseCode: "ABC 101", courseName: "Stored course", grade: null, credit: 3 }],
    }));
    try {
      vi.setSystemTime(new Date(2026, month, 15));
      state.language = "en";
      const data = curriculum(course("ABC 101", 1), course("ABC 102", 2));
      data.prerequisites["ABC 102"] = { courseCode: "ABC 102", expression: { kind: "course", courseCode: "ABC 101" } };
      const html = renderToStaticMarkup(createElement(PlanView, { audit: {
        curriculum: data,
        progress: emptyProgress(1), program: null,
        enrollment: { id: "main", type: "main", facultyId: "science", facultyName: "Science", educationLevel: "undergraduate", planType: "undergraduate", programCode: "TEST", programName: "Test", curriculumPlanId: 1, curriculumPlanName: "Test" },
      }}));
      const headings = Array.from(html.matchAll(/<h3[^>]*>(.*?)<\/h3>/g), match => match[1].replace(/<[^>]+>/g, ""));
      expect(headings).toEqual(month === 5
        ? ["2025-2026 Spring", "2026-2027 Fall", "2026-2027 Spring"]
        : ["2026-2027 Fall", "2026-2027 Spring", "2027-2028 Fall", "2027-2028 Spring"]);
      const currentCard = html.split("<h3")[1].split("</section>")[0];
      expect(currentCard).toContain("Current semester");
      expect(currentCard).not.toContain("ABC 101");
      expect(currentCard).not.toContain(" / ");
      expect(html).toContain("ABC 101");
      expect(read).not.toHaveBeenCalled();
      const options = Array.from(html.matchAll(/<option[^>]*>([^<]*)<\/option>/g), match => match[1]);
      expect(options[0]).toBe(headings[1]);
      expect(options).not.toContain(headings[0]);
      expect(html).not.toContain("academic year");
      expect(Array.from(html.matchAll(/lg:col-start-(\d)/g), match => match[1])).toEqual(columns);
    } finally {
      read.mockRestore();
      vi.useRealTimers();
    }
  },
);

it.each([true, false])("shows the current fall even when all courses are completed (%s)", completed => {
  vi.useFakeTimers();
  try {
    vi.setSystemTime(new Date(2026, 11, 17));
    state.language = "tr";
    const progress = emptyProgress(1);
    if (completed) progress.courses["ABC 102"] = { state: "passed" };
    const html = renderToStaticMarkup(createElement(PlanView, { audit: {
      curriculum: curriculum(course("ABC 102", 2)), progress, program: null,
      enrollment: { id: "main", type: "main", facultyId: "science", facultyName: "Science", educationLevel: "undergraduate", planType: "undergraduate", programCode: "TEST", programName: "Test", curriculumPlanId: 1, curriculumPlanName: "Test" },
    }}));
    const cards = html.split("<h3").slice(1);
    expect(cards[0]).toContain("2026-2027 Güz");
    expect(cards[0]).toContain("Mevcut dönem");
    expect(cards[0]).not.toContain("ABC 102");
    if (completed) expect(cards).toHaveLength(1);
    else {
      expect(cards[1]).toContain("2026-2027 Bahar");
      expect(cards[1]).toContain("ABC 102");
    }
  } finally {
    state.language = "en";
    vi.useRealTimers();
  }
});

it("defaults to the current Economics undergraduate plan regardless of list order", async () => {
  const plans = await getCurriculumPlans("ECNE_LS", "undergraduate");
  expect(defaultReferenceId(plans)).toBe(1494);
  expect(defaultReferenceId(plans.reverse())).toBe(1494);
  expect(defaultReferenceId(plans.filter(plan => !plan.isCurrent))).toBeUndefined();
  expect(defaultReferenceId([])).toBeUndefined();
});

// The stored catalog flattens the tables. Semester headings verified against
// https://obs.itu.edu.tr/public/DersPlan/DersPlanDetay/1494 on 2026-12-17.
const economicsSemesters = [
  ["ECN 105E", "MAT 103E", "BIL 100E", "ECN 103E", "TUR 121", "ATA 121", "ING 100"],
  ["ECN 102E", "MAT 104E", "BIL 113E", "ATA 122", "ING 112A", "DAN 102"],
  ["ECN 211E", "ECN 201E", "ING 201A", "ECN 207E"],
  ["ECN 208E", "ECN 202E", "ECN 210E", "TUR 122", "ISL 364E"],
  ["ECN 301E", "ECN 303E", "ECN 305E", "ECN 311E", "ECN 309E"],
  ["ECN 302E", "ECN 314E", "ECN 308E", "ECN 312E", "ECN 432E"],
  ["ECN 401E"],
  ["ECN 4902E"],
];

type StoredPlan = {
  id: number;
  programCode: string;
  planType: "cap" | "undergraduate";
  courses: { kind: string; code: string; title: string; credit: string }[];
};
const { plans }: { plans: StoredPlan[] } = JSON.parse(readFileSync("src/data/itu/curriculum-catalog.json", "utf8"));

it.each([2254, 2255, 2256, 2644])("maps the named requirements of Economics double-major plan %i to plan 1494", id => {
  const source = plans.find(plan => plan.id === id)!;
  const undergraduate = plans.find(plan => plan.id === 1494)!;
  expect(source.programCode).toBe(undergraduate.programCode);
  const codes = undergraduate.courses.filter(item => item.kind === "course").map(item => item.code);
  expect(codes).toEqual(economicsSemesters.flat());
  const reference = curriculum(...economicsSemesters.flatMap((codes, i) => codes.map(code => course(code, i + 1))));
  reference.planId = undergraduate.id;
  reference.programCode = undergraduate.programCode;
  reference.planType = undergraduate.planType;
  const data = curriculum(...source.courses.map((item, i): ItuCurriculumItem => {
    const creditOptions = parseNumericOptions(item.credit);
    if (item.kind === "course") return { ...course(item.code, 1), creditOptions };
    return { kind: "elective-slot", id: String(i), semester: 1, title: item.title, creditOptions, ectsOptions: [], courses: [] };
  }));
  data.planId = id;
  data.programCode = source.programCode;
  data.planType = source.planType;
  const plan = graduationPlan(data, emptyProgress(id), "fall", 100, { curriculum: reference });
  expect(plan.unresolved).toHaveLength(3);
  expect(plan.unresolved.every(entry => entry.item.kind === "elective-slot")).toBe(true);
  expect(plan.terms.flatMap(term => term.entries)).toHaveLength(source.courses.length - 3);
  for (const term of plan.terms) {
    for (const entry of term.entries) {
      const semester = economicsSemesters.findIndex(codes => codes.includes(entry.item.id)) + 1;
      expect(entry.semester).toBe(semester);
      if (entry.item.id !== "MAT 104E") expect(term.season).toBe(semester % 2 ? "fall" : "spring");
      expect(entry.item.semester).toBe(1);
    }
  }
});

it("uses the selected version for priority, language variants and season, retaining double-major progress and credits", () => {
  const data = curriculum(course("ECN 301E", 1), course("ECN 201E", 1, 4), course("ECN 202E", 1));
  data.planType = "cap";
  const current = curriculum(course("ECN 301E", 5), course("ECN201", 3), course("ECN 202E", 4));
  const older = curriculum(course("ECN 301E", 5), course("ECN201", 4), course("ECN 202E", 4));
  const progress = emptyProgress(1);
  progress.courses["ECN 202"] = { state: "passed" };
  const before = graduationPlan(data, progress, "fall", 4, { curriculum: current });
  expect(before.terms.map(term => term.credits)).toEqual([4, 0, 3]);
  progress.courses["ECN 201E"] = { state: "failed" };
  const after = graduationPlan(data, progress, "fall", 4, { curriculum: older });
  expect(after.terms.map(term => term.credits)).toEqual([3, 4]);
  expect(after.terms[1].entries[0].failed).toBe(true);
  expect(after.count).toBe(2);
});

it("keeps missing or ambiguous matches manual, honors prerequisites and allows clearing a season", () => {
  const data = curriculum(course("ECN 201E", 1), course("ECN 202E", 1), course("KIM 111E", 1),
    { kind: "elective-slot", semester: 1, id: "slot", title: "Elective", courses: [], creditOptions: [3], ectsOptions: [] });
  data.planType = "cap";
  data.prerequisites["ECN 202E"] = { courseCode: "ECN 202E", expression: { kind: "course", courseCode: "ECN 201E" } };
  const progress = emptyProgress(1);
  const missing = graduationPlan(data, progress, "spring", 18);
  expect(missing.terms[0].entries.map(entry => entry.item.id)).toEqual(["KIM 111E"]);
  expect(missing.unresolved).toHaveLength(3);
  const reference = curriculum(course("ECN 201E", 1), course("ECN 201E", 2), course("ECN 202E", 4));
  const assigned = graduationPlan(data, progress, "spring", 18, {
    curriculum: reference, assignments: { "ECN 201E": "spring", slot: "fall" },
  });
  expect(assigned.terms.map(term => term.credits)).toEqual([6, 3, 3]);
  expect(assigned.unresolved).toEqual([]);
  expect(assigned.count).toBe(4);
  const cleared = graduationPlan(data, progress, "spring", 18, { curriculum: reference });
  expect(cleared.unresolved).toHaveLength(2);
  expect(cleared.remaining.map(entry => entry.item.id)).toEqual(["ECN 202E"]);
});

it("shares capacity across programs and counts a common language variant only once", () => {
  const main = curriculum(course("MAT 103", 1, 4), course("ABC 101", 1));
  const cap = curriculum(course("MAT103E", 1, 3), course("ECN 201E", 1));
  cap.planType = "cap";
  const reference = curriculum(course("MAT 103E", 1), course("ECN 201E", 3));
  const progress = emptyProgress(2);
  progress.courses["MAT 103E"] = { state: "failed" };
  const programs = [{ curriculum: main, progress: emptyProgress(1) }, { curriculum: cap, progress, reference }];
  const plan = combinedGraduationPlan(programs, "fall", 7);
  expect(plan.count).toBe(3);
  expect(plan.terms.map(term => term.credits)).toEqual([7, 0, 3]);
  expect(plan.terms[0].entries[0]).toMatchObject({ failed: true, credit: 4, programIndexes: [0, 1] });
  expect(plan.terms[2].entries[0].programIndexes).toEqual([1]);
  expect(combinedGraduationPlan(programs, "fall", 10).terms.map(term => term.credits)).toEqual([10]);
  programs[0].progress.courses["MAT 103"] = { state: "passed" };
  const completed = combinedGraduationPlan(programs, "fall", 7);
  expect(completed.count).toBe(2);
  expect(completed.terms.map(term => term.credits)).toEqual([6]);
});

it("enforces prerequisites from either program and credits a shared completion once", () => {
  const main = curriculum(course("ABC 101", 1), course("ECN 201E", 3));
  const cap = curriculum(course("ECN 201E", 1), course("ECN 202E", 1));
  cap.planType = "cap";
  cap.prerequisites = {
    "ECN 201E": { courseCode: "ECN 201E", expression: { kind: "course", courseCode: "ABC 101" } },
    "ECN 202E": { courseCode: "ECN 202E", minimumCredits: 7 },
  };
  const programs = [{ curriculum: main, progress: emptyProgress(1) },
    { curriculum: cap, progress: emptyProgress(2), reference: curriculum(course("ECN 201E", 3), course("ECN 202E", 4)) }];
  const plan = combinedGraduationPlan(programs, "fall", 20);
  expect(plan.terms.map(term => term.credits)).toEqual([3, 0, 3]);
  expect(plan.remaining.map(entry => entry.item.id)).toEqual(["ECN 202E"]);
  programs[0].progress.courses["ABC 101"] = { state: "passed" };
  expect(combinedGraduationPlan(programs, "fall", 20).terms.map(term => term.credits)).toEqual([3]);
});

it("handles conflicting seasons manually and keeps same-ID electives independent", () => {
  const slot: ItuCurriculumItem = { kind: "elective-slot", id: "slot", semester: 2, title: "Choice", creditOptions: [2], ectsOptions: [], courses: [] };
  const main = curriculum(course("ABC 101", 1), slot);
  const cap = curriculum(course("ABC 101", 1), slot);
  cap.planType = "cap";
  const programs = [{ curriculum: main, progress: emptyProgress(1) },
    { curriculum: cap, progress: emptyProgress(2), reference: curriculum(course("ABC 101", 2)) }];
  const plan = combinedGraduationPlan(programs, "fall", 8);
  expect(plan.count).toBe(3);
  expect(plan.unresolved.map(entry => entry.key)).toEqual(["0:ABC 101", "1:slot"]);
  const assigned = combinedGraduationPlan(programs, "fall", 8, { "0:ABC 101": "fall", "1:slot": "fall" });
  expect(assigned.unresolved).toEqual([]);
  expect(assigned.terms.map(term => term.credits)).toEqual([5, 2]);
});
