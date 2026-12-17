import { responseJson } from "@/lib/http/responseJson";
import type { ItuCurriculum, ItuCurriculumPlan } from "@/lib/itu/curriculum/types";

export function defaultReferenceId(plans: ItuCurriculumPlan[]) {
  const current = plans.filter(plan => plan.isCurrent);
  if (current.length === 1) return current[0].id;
  return plans.length === 1 ? plans[0].id : undefined;
}

// Only the double-major plan defines requirements. The undergraduate plan
// supplies offering seasons when available.
export async function loadSemesterReference(programCode: string, signal: AbortSignal) {
  const query = `programCode=${encodeURIComponent(programCode)}&planType=undergraduate`;
  try {
    const { plans } = await responseJson<{ plans: ItuCurriculumPlan[] }>(
      await fetch(`/api/itu/curriculum/plans?${query}`, { signal }),
    );
    const id = defaultReferenceId(plans);
    if (!id) return undefined;
    const { curriculum } = await responseJson<{ curriculum: ItuCurriculum }>(
      await fetch(`/api/itu/curriculum/${id}?${query}`, { signal }),
    );
    if (curriculum.planId === id && curriculum.programCode === programCode &&
        curriculum.planType === "undergraduate" && curriculum.semesters.length) return curriculum;
  } catch (error) {
    if (signal.aborted) throw error;
    // A missing reference must not prevent the student from seeing their plan.
  }
  return undefined;
}
