export function parseAcademicNumber(value: string): number | undefined {
  const text = value.trim().replace(",", ".");
  if (!/^\d+(?:\.\d+)?$/.test(text)) return undefined;
  const number = Number(text);
  return Number.isFinite(number) ? number : undefined;
}

export function parseNumericOptions(value: string): number[] {
  const options = new Set<number>();
  for (const part of value.split("/")) {
    if (!part.trim()) continue;
    const number = parseAcademicNumber(part);
    if (number === undefined) return [];
    options.add(number);
  }
  return [...options];
}

export function firstNumericValue(value: string): number | undefined {
  return parseNumericOptions(value)[0];
}
