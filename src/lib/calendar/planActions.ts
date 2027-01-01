import { getCourseById, getSectionById } from "@/lib/calendar/catalog";
import type { CourseSelection, FacultyOption } from "@/types/calendar";

export function getLocalCreditTotal(
  selections: CourseSelection[],
  catalog: FacultyOption[],
): number | null {
  const counted = new Set<string>();
  let total = 0;
  for (const selection of selections) {
    if (!selection.courseId) continue;
    const key = JSON.stringify([selection.facultyCode, selection.courseId]);
    if (counted.has(key)) continue;
    counted.add(key);
    const credit = getCourseById(catalog, selection.facultyCode, selection.courseId)?.localCredits;
    if (typeof credit !== "number" || !Number.isFinite(credit) || credit < 0) return null;
    total += credit;
  }
  return total;
}

export function createCrnBookmarklet(selections: CourseSelection[], catalog: FacultyOption[]): {
  url: string | null;
  crns: string[];
  error: "invalidCrn" | null;
} {
  const selected = selections.filter((selection) => selection.courseId || selection.sectionId);
  if (!selected.length) return { url: null, crns: [], error: null };
  if (selected.length > 100) return { url: null, crns: [], error: "invalidCrn" };
  const crns: string[] = [];
  for (const selection of selected) {
    const section = getSectionById(
      getCourseById(catalog, selection.facultyCode, selection.courseId),
      selection.sectionId,
    );
    if (!section || typeof section.crn !== "string" || !/^\d{1,10}$/.test(section.crn)) {
      return { url: null, crns: [], error: "invalidCrn" };
    }
    crns.push(section.crn);
  }
  // Embed data only in the Base64 alphabet. Decode as text and preserve leading zeros.
  const encoded = btoa(crns.join(","));
  const script = `(function(){if(window.location.origin!=="https://obs.itu.edu.tr")return;var crns=atob("${encoded}").split(",");var inputs=document.querySelectorAll("input[type='number']");var index=0;function isVisible(element){for(var current=element;current;current=current.parentElement){var style=window.getComputedStyle(current);if(style.display==="none"||style.visibility==="hidden")return false;}return true;}inputs.forEach(function(input){if(!input.disabled&&!input.readOnly&&isVisible(input)&&index<crns.length){input.value=crns[index];input.dispatchEvent(new Event("input",{bubbles:true}));index++;}});})();`;
  return { url: `javascript:${script}`, crns, error: null };
}
