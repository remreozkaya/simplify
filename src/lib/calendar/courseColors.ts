export const COURSE_COLOR_STYLES = [
  "bg-course-sea",
  "bg-course-sage",
  "bg-course-wheat",
  "bg-course-lilac",
  "bg-course-rose",
  "bg-course-turquoise",
  "bg-course-peach",
  "bg-course-indigo",
].map((background) => ({
  block: `${background} border-foreground/20`,
  heading: "text-foreground",
  body: "text-foreground",
}));

function stableHash(value: string): number {
  let hash = 0;

  for (const character of value) {
    hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  }

  return hash;
}

export function getCourseColorStyle(
  selectionId: string,
  orderedSelectionIds: string[],
) {
  const selectionIndex = orderedSelectionIds.indexOf(selectionId);
  const colorIndex =
    selectionIndex >= 0 ? selectionIndex : stableHash(selectionId);

  return COURSE_COLOR_STYLES[colorIndex % COURSE_COLOR_STYLES.length];
}
