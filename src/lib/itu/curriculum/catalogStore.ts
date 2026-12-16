import { officialAcademicLabel } from "@/lib/i18n/academicLabels";
import { readFile, stat } from "node:fs/promises";
import { join } from "node:path";

import type { ItuFaculty, ItuPlanType } from "@/lib/itu/curriculum/types";

type StoredPlan = {
  id: number;
  programCode: string;
  programName: string;
  facultyId: string;
  planType: ItuPlanType;
  title: string;
  validityPeriod?: string | null;
  sourceUrl: string;
  associatedPrimaryPrograms?: { code: string; name: string }[];
  retrievedAt: string;
  courses?: unknown[];
};

type StoredCatalog = {
  version: 1;
  faculties: ItuFaculty[];
  programs: { code: string; name: string; facultyId: string; facultyName: string; planType: ItuPlanType }[];
  plans: StoredPlan[];
  electiveGroups?: Record<string, { courses?: unknown[] }>;
};

const catalogPath = join(process.cwd(), "src/data/itu/curriculum-catalog.json");
let snapshot: { version: string; data: Promise<StoredCatalog> } | undefined;

async function loadCatalog(): Promise<StoredCatalog> {
  const parsed = JSON.parse(await readFile(catalogPath, "utf8")) as StoredCatalog;
  if (parsed.version !== 1 || !parsed.faculties.length || !parsed.programs.length || !parsed.plans.length) {
    throw new Error("Invalid curriculum catalog");
  }
  return {
    ...parsed,
    faculties: parsed.faculties.map((faculty) => ({
      ...faculty,
      nameTr: faculty.nameTr ?? faculty.name,
      nameEn: faculty.nameEn ?? officialAcademicLabel(faculty.name, "en"),
    })),
  };
}

// Share one read across concurrent route requests. Imports can replace the file in place.
export async function readStoredCurriculumCatalog(): Promise<StoredCatalog | null> {
  let current;
  try {
    const { ino, size, mtimeMs, ctimeMs } = await stat(catalogPath);
    const version = [ino, size, mtimeMs, ctimeMs].join(":");
    if (snapshot?.version !== version) snapshot = { version, data: loadCatalog() };
    current = snapshot;
    return await current.data;
  } catch {
    if (snapshot === current) snapshot = undefined;
    return null;
  }
}
