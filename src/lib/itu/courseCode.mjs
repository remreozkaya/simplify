// OBS branch codes can include separators, for example U_ARCH and U_IPF-B.
export const COURSE_BRANCH_SOURCE = /(?=[A-ZÇĞİÖŞÜ_-]{2,8}(?![A-ZÇĞİÖŞÜ_-]))[A-ZÇĞİÖŞÜ]+(?:[_-][A-ZÇĞİÖŞÜ]+)*/u.source;
export const COURSE_CODE_SOURCE = String.raw`(${COURSE_BRANCH_SOURCE})\s*(\d{2,5})([A-Z]{0,3})`;
const COURSE_BRANCH_PATTERN = new RegExp(`^${COURSE_BRANCH_SOURCE}$`, "u");
export const COURSE_CODE_PATTERN = new RegExp(`^${COURSE_CODE_SOURCE}$`, "u");

/** @param {string} value */
export function isValidCourseBranchCode(value) {
  return COURSE_BRANCH_PATTERN.test(value);
}

/**
 * Canonical course-code representation used by curriculum, transcript, and
 * official-equivalence imports. Meaningful suffixes are deliberately retained.
 *
 * @param {string} value
 */
export function normalizeCourseCode(value) {
  const normalized = value.replace(/\s+/g, "").toUpperCase();
  const match = normalized.match(COURSE_CODE_PATTERN);
  return match
    ? `${match[1]} ${match[2]}${match[3]}`
    : value.replace(/\s+/g, " ").trim().toUpperCase();
}

/** @param {string} value */
export function isValidCourseCode(value) {
  return COURSE_CODE_PATTERN.test(value.replace(/\s+/g, "").toUpperCase());
}

/**
 * Return the normalized code followed by its Turkish/English counterpart.
 * `E` is the language marker; laboratory `L` remains meaningful, so `L`
 * pairs with `EL` rather than being removed.
 *
 * @param {string} value
 * @returns {string[]}
 */
export function courseLanguageVariants(value) {
  const normalized = normalizeCourseCode(value);
  const match = normalized.match(COURSE_CODE_PATTERN);
  if (!match) return [normalized];
  const [, branch, number, suffix] = match;
  const counterpartSuffix =
    suffix === ""
      ? "E"
      : suffix === "E"
        ? ""
        : suffix === "L"
          ? "EL"
          : suffix === "EL"
            ? "L"
            : null;
  return counterpartSuffix === null
    ? [normalized]
    : [normalized, `${branch} ${number}${counterpartSuffix}`];
}

/** @param {string} value @returns {"EN" | "TR" | undefined} */
export function courseLanguageFromCode(value) {
  const normalized = normalizeCourseCode(value);
  const suffix = normalized.match(/\d{2,5}([A-Z]{0,3})$/)?.[1];
  if (suffix === "E" || suffix === "EL") return "EN";
  if (suffix === "" || suffix === "L") return "TR";
  return undefined;
}
