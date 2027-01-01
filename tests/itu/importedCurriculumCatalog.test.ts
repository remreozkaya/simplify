import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { isValidCourseCode } from "@/lib/itu/courseCode.mjs";
import targets from "@/data/itu/equivalence-targets.json";

type Catalog = {
  faculties: { id: string; name: string }[];
  programs: { code: string; facultyId: string; planType: string }[];
  plans: { id: number; programCode: string; planType: string; sourceUrl: string; courses: unknown[]; associatedPrimaryPrograms: { code: string }[] }[];
  electiveGroups: Record<string, { courses: { code: string; title: string }[] }>;
  prerequisites: unknown[];
  failures: unknown[];
};

const catalog = JSON.parse(readFileSync(join(process.cwd(), "src/data/itu/curriculum-catalog.json"), "utf8")) as Catalog;

describe("stored official İTÜ curriculum snapshot", () => {
  it("keeps elective names separate from course codes", () => {
    const invalid = Object.values(catalog.electiveGroups).flatMap(group =>
      group.courses.filter(course => !course.title.trim() || !isValidCourseCode(course.code)));
    expect(invalid).toEqual([]);
  });

  it("matches each equivalence target to a unique undergraduate program and plan", () => {
    const plans = new Set(catalog.plans.filter(p => p.planType === "undergraduate").map(p => p.programCode + ":" + p.id));
    const ids = targets.map(t => t.programCode + ":" + t.planId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.filter(id => !plans.has(id))).toEqual([]);
  });

  it("contains complete faculty-linked program sets for all supported plan types", () => {
    const facultyIds = new Set(catalog.faculties.map((faculty) => faculty.id));
    expect(catalog.faculties.length).toBeGreaterThan(1);
    expect(catalog.programs.every((program) => facultyIds.has(program.facultyId))).toBe(true);
    expect(new Set(catalog.programs.map((program) => program.planType))).toEqual(new Set(["undergraduate", "cap", "yandal"]));
  });

  it("preserves plan sources, contents, eligibility relationships, and prerequisites", () => {
    expect(catalog.plans.every((plan) => plan.id > 0 && plan.sourceUrl.includes(`/DersPlan/DersPlanDetay/${plan.id}`))).toBe(true);
    expect(catalog.plans.filter((plan) => plan.courses.length > 0).length).toBeGreaterThan(catalog.plans.length * 0.95);
    expect(catalog.plans.some((plan) => plan.planType === "cap" && plan.associatedPrimaryPrograms.length > 0)).toBe(true);
    expect(catalog.plans.some((plan) => plan.planType === "yandal")).toBe(true);
    expect(catalog.prerequisites.length).toBeGreaterThan(0);
    expect(catalog.failures).toEqual([]);
  });
});
