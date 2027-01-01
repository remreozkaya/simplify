import * as cheerio from "cheerio";

import { COURSE_BRANCH_SOURCE, COURSE_CODE_SOURCE, courseLanguageVariants, normalizeCourseCode } from "../courseCode.mjs";

const spacedBranch = new RegExp(String.raw`^(${COURSE_BRANCH_SOURCE})\s+`, "u");
const leadingCode = new RegExp(String.raw`^${COURSE_CODE_SOURCE}(?=\s|[A-ZÇĞİÖŞÜ]|$)`, "u");

function clean(value) {
  return value.replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
}

function leadingCourseCode(value, knownCourseCodes = []) {
  const cleaned = clean(value);
  const compact = cleaned.replace(spacedBranch, "$1");
  // OBS sometimes joins the title directly to the target code.
  const match = cleaned.match(leadingCode);
  if (!match || !/^($|\s)/.test(cleaned.slice(match[0].length))) {
    const known = knownCourseCodes.find(course =>
      compact.startsWith(course.compact) && !/^\d/.test(compact.slice(course.compact.length)));
    if (known) return { normalized: known.normalized, official: known.normalized };
  }
  if (!match) return null;
  const official = `${match[1]} ${match[2]}${match[3]}`;
  return { normalized: official, official };
}

function cellLines($, cell) {
  const html = $(cell).html() ?? "";
  return html
    .split(/<br\s*\/?\s*>/i)
    .map((fragment) => clean(cheerio.load(fragment).text()))
    .filter(Boolean);
}

/**
 * Parse the official "Plandaki Ders / Denk Dersler" response. Each listed
 * equivalent is an OR alternative; no reverse or transitive rule is created.
 */
export function parseOfficialEquivalenceTable(html, knownTargetCourseCodes = [], joinedTitles = new Map()) {
  const $ = cheerio.load(html);
  const targets = knownTargetCourseCodes
    .flatMap(code => code.endsWith("E") ? courseLanguageVariants(code) : [normalizeCourseCode(code)])
    .map(normalized => ({ normalized, compact: normalized.replace(/\s+/g, "") }))
    .sort((first, second) => second.compact.length - first.compact.length);
  const records = [];
  const failures = [];
  const tables = $("table").filter((_, table) => {
    const heading = clean($(table).find("tr").first().text());
    return /(Plandaki Ders|Course in Plan)/i.test(heading) && /(Denk Dersler|Equivalent Courses)/i.test(heading);
  });
  // An absent section or an empty cell declares no official equivalents.
  tables.find("tbody tr").each((rowIndex, row) => {
    const cells = $(row).find("td");
    if (cells.length < 2) return;
    // OBS concatenates codes with titles, including acronyms such as "CBS".
    // Only split an ambiguous suffix when the complete catalog label matches.
    const label = clean($(cells[0]).text());
    const exactCode = joinedTitles.get(label);
    const target = exactCode ? { normalized: exactCode, official: exactCode } : leadingCourseCode(label, targets);
    if (!target) {
      failures.push({ row: rowIndex + 1, reason: "Target course code could not be parsed.", raw: clean($(cells[0]).text()) });
      return;
    }
    const lines = cellLines($, cells[1]);
    if (!lines.length) return;
    const alternatives = lines.map((line) => leadingCourseCode(line)).filter(Boolean);
    if (alternatives.length !== lines.length) {
      failures.push({ row: rowIndex + 1, reason: "One or more equivalent course codes could not be parsed.", raw: clean($(cells[1]).text()) });
      return;
    }
    records.push({ target, alternatives });
  });
  const consolidated = new Map();
  records.forEach((record) => {
    const existing = consolidated.get(record.target.normalized);
    if (!existing) {
      consolidated.set(record.target.normalized, record);
      return;
    }
    const alternatives = new Map([...existing.alternatives, ...record.alternatives].map((alternative) => [alternative.normalized, alternative]));
    consolidated.set(record.target.normalized, { ...existing, alternatives: [...alternatives.values()] });
  });
  return { records: [...consolidated.values()], failures };
}

export function parsePlanCourseCodes(html) {
  const $ = cheerio.load(html);
  const codes = [];
  $("table.datalist tbody tr").each((_, row) => {
    const first = clean($(row).find("td").first().find("a").first().text() || $(row).find("td").first().text());
    if (/^(?:Dersler|Courses)$/i.test(first)) return;
    const code = leadingCourseCode(first);
    if (code) codes.push(code.normalized);
  });
  return [...new Set(codes)];
}
