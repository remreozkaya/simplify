import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { parseCurriculumDetail } from "@/lib/itu/curriculum/parsers/parseCurriculumDetail";
import { parseCurriculumPlans } from "@/lib/itu/curriculum/parsers/parseCurriculumPlans";
import { parseElectiveGroup } from "@/lib/itu/curriculum/parsers/parseElectiveGroup";
import {
  parsePrerequisiteBranches,
  parsePrerequisites,
} from "@/lib/itu/curriculum/parsers/parsePrerequisites";
import {
  collectElectiveGroupIds,
  collectPrerequisiteBranchCodes,
} from "@/lib/itu/curriculum/services/getCurriculum";

function fixture(name: string) {
  return readFileSync(
    join(process.cwd(), "tests/fixtures/itu/curriculum", name),
    "utf8",
  );
}

describe("ITU curriculum parsers", () => {
  it("parses every historical plan and identifies the current plan", () => {
    const plans = parseCurriculumPlans(fixture("plans.html"), "BLGE_LS");
    expect(plans.map((plan) => plan.id)).toEqual([2340, 1562, 1194]);
    expect(plans[0].isCurrent).toBe(true);
    expect(plans[1].isCurrent).toBe(false);
  });

  it("preserves non-undergraduate plan types, versions, sources, and associated programs", () => {
    const plans = parseCurriculumPlans(fixture("plans.html"), "END_LS", "cap");
    expect(plans).toHaveLength(3);
    expect(plans[0]).toMatchObject({
      planType: "cap",
      sourceUrl: "https://obs.itu.edu.tr/public/DersPlan/DersPlanDetay/2340",
    });
    const detail = parseCurriculumDetail(
      `<div class="content-area"><h1>Target</h1><h2>MAT_END ÇAP Programı</h2><table class="datalist"><tbody><tr><td><a>END 112E</a></td><td>Course</td><td>English</td><td>Z</td><td>3</td><td>5</td><td>3</td><td>0</td><td>0</td><td>TM</td></tr></tbody></table><h2>İlişkili Programlar</h2><table id="dersPlanProgramList" class="datalist"><tbody><tr><td>MAT_LS</td><td>Matematik</td><td>today</td></tr></tbody></table></div>`,
      77,
      "END_LS",
    );
    expect(detail.semesters[0].items).toHaveLength(1);
    expect(detail.associatedPrimaryProgramCodes).toEqual(["MAT_LS"]);
  });

  it("parses semesters, courses, elective slots, decimal commas, alternatives, totals, and notes", () => {
    const curriculum = parseCurriculumDetail(
      fixture("detail.html"),
      2340,
      "BLGE_LS",
    );
    expect(curriculum.semesters).toHaveLength(2);
    expect(curriculum.semesters[0].items[0]).toMatchObject({
      kind: "course",
      code: "MAT 103E",
      creditOptions: [4],
      ectsOptions: [6.5],
      requirementType: "compulsory",
    });
    expect(curriculum.semesters[1].items[0]).toMatchObject({
      kind: "elective-slot",
      groupId: 11778,
      creditOptions: [3],
      ectsOptions: [4, 5],
    });
    expect(curriculum.semesters[1].items[1]).toMatchObject({
      requirementType: "elective",
      creditOptions: [4.5],
    });
    expect(curriculum).toMatchObject({ totalCredit: 130, totalEcts: 240 });
    expect(curriculum.note).toContain("internship");
  });

  it("parses and deduplicates elective courses", () => {
    const group = parseElectiveGroup(fixture("elective.html"));
    expect(group.title).toBe("TM Elective I");
    expect(group.courses).toHaveLength(2);
    expect(group.courses[0]).toMatchObject({
      code: "BLG 337E",
      title: "Principles of Computer Communication",
      ectsOptions: [4.5],
    });
    expect(group.courses[1].ectsOptions).toEqual([4, 5]);
  });

  it("parses the plain-text course codes in current OBS elective groups", () => {
    const group = parseElectiveGroup(fixture("elective-plain-text.html"));
    expect(group.title).toBe("TM Elective I");
    expect(group.courses).toHaveLength(9);
    expect(group.courses.find((course) => course.code === "BLG 337E")).toMatchObject({
      title: "Principles of Computer Comm.", language: "EN", creditOptions: [3], ectsOptions: [5],
    });
    expect(group.courses.find((course) => course.code === "BLG 442E")?.title).toBe("Tech.&Innov. Mng.for Inf.Tech.");
  });

  it("keeps punctuated OBS branch codes in elective groups", () => {
    const group = parseElectiveGroup(`<table class="datalist"><tbody>
      <tr><td>U_IPF-B09E<br>Engineering Mathematics</td><td>English</td><td>3</td><td>5</td></tr>
    </tbody></table>`);
    expect(group.courses).toMatchObject([{ code: "U_IPF-B 09E", title: "Engineering Mathematics" }]);
  });

  it("recovers incomplete language codes only from a unique same-group official identity", () => {
    const html = fixture("elective-incomplete-codes.html");
    const identities = [
      { code: "ISP 101", title: "İspanyolca I" },
      { code: "ISP 102", title: "İspanyolca II" },
      { code: "ALM 101", title: "Almanca I" },
    ];
    const courses = parseElectiveGroup(html, identities).courses;
    expect(courses.find((course) => course.code === "ISP 101")).toMatchObject({ title: "İspanyolca I", creditOptions: [3], language: "İspanyolca" });
    expect(courses.find((course) => course.code === "ALM 101")?.title).toBe("Almanca I");
    expect(courses.find((course) => course.code === "ARB 101")).toBeDefined();
    expect(courses.some((course) => course.code === "ISP 201")).toBe(false);
    expect(parseElectiveGroup(html).courses.some((course) => course.code === "ISP 101")).toBe(false);
    expect(parseElectiveGroup(html, [...identities, { code: "ISP 999", title: "İspanyolca I" }]).courses.some((course) => course.code === "ISP 101")).toBe(false);
  });

  it("deduplicates repeated elective group requests across distinct slots", () => {
    const curriculum = parseCurriculumDetail(
      fixture("detail.html"),
      2340,
      "BLGE_LS",
    );
    const slot = curriculum.semesters[1].items[0];
    if (slot.kind !== "elective-slot")
      throw new Error("Fixture elective slot is missing.");
    curriculum.semesters[1].items.push({ ...slot, id: `${slot.id}:copy` });
    expect(collectElectiveGroupIds(curriculum)).toEqual([11778]);
  });

  it("loads prerequisite branches used only by elective pools", () => {
    const curriculum = parseCurriculumDetail(
      fixture("detail.html"),
      2340,
      "BLGE_LS",
    );
    const slot = curriculum.semesters[1].items[0];
    if (slot.kind !== "elective-slot")
      throw new Error("Fixture elective slot is missing.");
    slot.courses = [
      {
        code: "YZV 411E",
        title: "AI elective",
        creditOptions: [3],
        ectsOptions: [5],
      },
      {
        code: "ITB 201",
        title: "Humanities elective",
        creditOptions: [3],
        ectsOptions: [5],
      },
    ];

    expect(collectPrerequisiteBranchCodes(curriculum)).toEqual([
      "BLG",
      "ITB",
      "MAT",
      "YZV",
    ]);
  });

  it("parses branch IDs, prerequisite logic, grades, and earned-credit conditions", () => {
    expect(parsePrerequisiteBranches(fixture("branches.html")).branches).toEqual({
      BLG: 3,
      BBF: 310,
    });
    const { records } = parsePrerequisites(fixture("prerequisites.html"));
    expect(records).toHaveLength(3);
    expect(
      records.find((record) => record.courseCode === "BLG 212E")?.expression,
    ).toMatchObject({
      kind: "or",
    });
    expect(
      records.find((record) => record.courseCode === "BLG 4901E"),
    ).toMatchObject({
      minimumCredits: 95,
      expression: { kind: "and" },
    });
  });
});

it.each(["-1", "0x10", "1e2", "3 / invalid", "20 / 40", "9 5"])(
  "keeps ambiguous or malformed prerequisite credit thresholds unknown (%s)", value => {
    const { records } = parsePrerequisites(`<table><tbody><tr><td>MAT 201</td><td></td><td></td><td>${value}</td></tr></tbody></table>`);
    expect(records[0].expression?.kind).toBe("unknown");
    expect(records[0].minimumCredits).toBeUndefined();
  },
);

it("preserves uncertainty when two rows disagree about a prerequisite", () => {
  const row = (credits: number) => `<tr><td>MAT 201</td><td></td><td></td><td>${credits}</td></tr>`;
  const read = (...values: number[]) => parsePrerequisites(`<table><tbody>${values.map(row).join("")}</tbody></table>`).records[0];
  expect(read(60, 40).expression?.kind).toBe("unknown");
  expect(read(40, 60).expression?.kind).toBe("unknown");
  expect(read(60, 60).minimumCredits).toBe(60);
});
