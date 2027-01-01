import { expect, it } from "vitest";
import { getCurriculum } from "@/lib/itu/curriculum/services/getCurriculum";
import { getUndergraduateBranches } from "@/lib/itu/services/getUndergraduateBranches";
import { getCoursesByBranch } from "@/lib/itu/services/getCoursesByBranch";
import { toCalendarCatalog } from "@/lib/itu/adapters/toCalendarCatalog";
import { applyTranscriptImport, curriculumTotals } from "@/lib/curriculum/graduation";
import { emptyProgress } from "@/lib/curriculum/progress";
import { parseTranscriptMarkdown } from "@/lib/curriculum/transcript";
import { generateConflictFreeSchedules } from "@/lib/schedule/generator";
import { generatedScheduleToWeeklyProgram } from "@/lib/schedule/conversion";
import { parseStoredWeeklyPrograms } from "@/lib/calendar/persistence";

it("matches a synthetic transcript against a live OBS curriculum", async () => {
  const curriculum = await getCurriculum(2340, "BLGE_LS");
  // A published prerequisite row can lack a target code. Report that uncertainty
  // separately from a failed fetch or a failed transcript match.
  const partial = curriculum.warnings.filter(message => message.startsWith("Some prerequisites for "));
  if (partial.length) console.warn(partial);
  expect(curriculum.warnings).toEqual(partial);
  expect(curriculum.prerequisiteDataAvailable).toBe(true);
  const transcript = parseTranscriptMarkdown("Completed English Courses\n202610\t1\tFIZ101E\tPhysics I\t3\tAA");
  const result = applyTranscriptImport(curriculum, emptyProgress(curriculum.planId), transcript);
  expect(result.unmatched).toEqual([]);
  expect(curriculumTotals(curriculum, result.progress)).toMatchObject({ earnedCourses: 1, earnedCredit: 3 });
});

it("converts published OBS sections into a restorable weekly plan", async () => {
  const branch = (await getUndergraduateBranches()).find(({ code }) => code === "BLG");
  if (!branch) throw new Error("OBS does not list BLG");
  const catalog = toCalendarCatalog(await getCoursesByBranch({ branchId: branch.id, branchCode: branch.code }));
  expect(catalog.semester).toBeTruthy();
  const course = catalog.courses.find(item => item.sections.some(section => section.meetings.length));
  if (!course) throw new Error("No BLG meetings published for " + catalog.semester);
  const { schedules } = generateConflictFreeSchedules([{
    branchCode: branch.code, courseId: course.id, courseCode: course.code, courseTitle: course.title,
    sections: course.sections.filter(section => section.meetings.length),
  }]);
  expect(schedules[0]?.conflictCount).toBe(0);
  const program = generatedScheduleToWeeklyProgram(schedules[0], { id: "live", name: "OBS" });
  const [restored] = parseStoredWeeklyPrograms(JSON.parse(JSON.stringify([program])));
  expect(restored.courseSelections[0].sectionId).toBe(schedules[0].selections[0].sectionId);
  expect(restored.courseBlocks.length).toBeGreaterThan(0);
});
