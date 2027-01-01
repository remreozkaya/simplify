import registry from "@/data/itu/academic-translations.json";
import type { Language } from "@/lib/i18n/translations";

const englishLabels: Readonly<Record<string, string>> = registry.labels;
const turkishLabels = new Map(Object.entries(englishLabels).map(([tr, en]) => [en, tr]));
const clean = (value: string) => value.replace(/\s+/g, " ").trim();
const academicYears = (value: string) => value.match(/\d{4}-\d{4}/g)?.join(",");

/** Exact source pairs from the public İTÜ catalogue; unknown names stay unchanged. */
export function officialAcademicLabel(value: string, language: Language) {
  const key = clean(value);
  const translated = language === "en" ? englishLabels[key] : turkishLabels.get(key);
  // Some official English headings repeat the current period for an older plan.
  if (!translated || academicYears(key) !== academicYears(translated)) return value;
  return translated;
}
