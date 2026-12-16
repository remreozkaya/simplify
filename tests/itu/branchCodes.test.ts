import { expect, it } from "vitest";
import { importWeeklySemesterCourses } from "@/lib/curriculum/semesters";
import { courseInformationQuery } from "@/lib/itu/courseInformation.mjs";
import { parseOfficialEquivalenceTable } from "@/lib/itu/equivalence/parser.mjs";
import { parseCourseInformation } from "@/lib/itu/parsers/parseCourseInformation.mjs";
import { parseUndergraduateBranches } from "@/lib/itu/parsers/parseUndergraduateBranches";
import { ituCoursesQuerySchema } from "@/lib/itu/schemas";

it.each(["U_ARCH", "U_IPF-B"])("keeps %s through branch lookup and weekly import", branch => {
  const code = `${branch} 09E`;
  expect(parseUndergraduateBranches([{ id: 1, code: branch }])).toEqual([{ id: 1, code: branch }]);
  expect(ituCoursesQuerySchema.safeParse({ branchId: 1, branchCode: branch }).success).toBe(true);
  const courses = importWeeklySemesterCourses({
    id: "p", name: "Plan", updatedAt: "", courseBlocks: [],
    courseSelections: [{ id: "s", facultyCode: branch, courseId: `${branch}:${code}`, sectionId: "1", courseBlockIds: [] }],
  }, new Map());
  expect(courses).toEqual([{ courseCode: code, courseName: code, credit: null, grade: null }]);
});

it("distinguishes branch hyphens from course separators in OBS rows", () => {
  expect(courseInformationQuery("U_IPF-B 09E")).toMatchObject({ branch: "U_IPF-B", number: "09" });
  const html = '<table><tr><td>U_IPF-B09 -U_IPF-B09E</td><td><a href="/public/DersKatalog/DersKatalogBilgiBransDersKodu?bransKodu=U_IPF-B&amp;dersNo=09">Catalog</a></td></tr></table>';
  expect(parseCourseInformation(html, "U_IPF-B 09E")).toBe("available");
  expect(parseCourseInformation(html, "U_IPF-B 08E")).toBe("unknown");
});

it("parses separator branches on both sides of directional equivalents", () => {
  const html = '<table><thead><tr><th>Course in Plan</th><th>Equivalent Courses</th></tr></thead><tbody><tr><td>U_IPF-B 09EEngineering</td><td>U_ARCH 101E Design</td></tr></tbody></table>';
  const parsed = parseOfficialEquivalenceTable(html, ["U_IPF-B 09E"]);
  expect(parsed.failures).toEqual([]);
  expect(parsed.records).toMatchObject([{ target: { normalized: "U_IPF-B 09E" }, alternatives: [{ normalized: "U_ARCH 101E" }] }]);
});
