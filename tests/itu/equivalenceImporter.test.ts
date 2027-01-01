import { readFileSync, mkdtempSync, mkdirSync, copyFileSync, writeFileSync, symlinkSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";

import { mergeVerifiedScope } from "@/lib/itu/equivalence/importState.mjs";
import { parseOfficialEquivalenceTable } from "@/lib/itu/equivalence/parser.mjs";
import { getEquivalenceStore, getStoredEquivalenceRules } from "@/lib/curriculum/equivalenceStore";

const html = readFileSync("tests/fixtures/itu/equivalence.html", "utf8");

describe("official equivalence importer", () => {
  it("parses official direction and preserves meaningful suffixes", () => {
    const parsed = parseOfficialEquivalenceTable(html, ["BLG 113E", "FIZ 101L"]);
    expect(parsed.failures).toEqual([]);
    expect(parsed.records[0]).toEqual({
      target: { normalized: "BLG 113E", official: "BLG 113E" },
      alternatives: [
        { normalized: "BLG 111", official: "BLG 111" },
        { normalized: "CEN 113E", official: "CEN 113E" },
      ],
    });
    expect(parsed.records[1].target.normalized).toBe("FIZ 101L");
  });

  it("is idempotent and never deletes verified rows after a temporary failure", () => {
    const existing = [{ id: "one", programCode: "BLG_LS", planId: 1561, branchCode: "BLG", active: true, verified: true }];
    const incoming = [{ ...existing[0], retrievedAt: "2026-09-01T00:00:00.000Z" }];
    const first = mergeVerifiedScope(existing, incoming, { programCode: "BLG_LS", planId: 1561, branchCode: "BLG" }, "2026-09-01T00:00:00.000Z");
    const second = mergeVerifiedScope(first.rules, incoming, { programCode: "BLG_LS", planId: 1561, branchCode: "BLG" }, "2026-09-01T00:00:00.000Z");
    expect(second.rules).toHaveLength(1);
    expect(second.stale).toBe(0);
    expect(mergeVerifiedScope(second.rules, [], { programCode: "BLG_LS", planId: 1561, branchCode: "BLG" }, "2026-09-02T00:00:00.000Z", false).rules).toEqual(second.rules);
  });

  it.each(["", " &nbsp; ", "<br />"])("treats an empty equivalence cell as no equivalents: %s", (cell) => {
    const parsed = parseOfficialEquivalenceTable(`<table><thead><tr><th>Plandaki Ders</th><th>Denk Dersler</th></tr></thead><tbody><tr><td>BLG 113E</td><td>${cell}</td></tr></tbody></table>`);
    expect(parsed).toEqual({ records: [], failures: [] });
  });

  it("returns no equivalents when the section is absent, ignoring unrelated course tables", () => {
    expect(parseOfficialEquivalenceTable('<table><tbody><tr><td>Credits</td><td>3</td></tr></tbody></table>'))
      .toEqual({ records: [], failures: [] });
  });

  it("still reports nonempty, unparseable equivalents", () => {
    const parsed = parseOfficialEquivalenceTable('<table><thead><tr><th>Plandaki Ders</th><th>Denk Dersler</th></tr></thead><tbody><tr><td>BLG 113E</td><td>unrecognized course</td></tr></tbody></table>');
    expect(parsed.records).toEqual([]);
    expect(parsed.failures).toHaveLength(1);
  });

  it("rejects partial rows instead of publishing only the readable alternatives", () => {
    const partial = html.replace("CEN 113E Introduction to Computer Engineering", "unreadable");
    const parsed = parseOfficialEquivalenceTable(partial, ["BLG 113E", "FIZ 101L"]);
    expect(parsed.failures).toHaveLength(1);
    expect(parsed.records.map(record => record.target.normalized)).toEqual(["FIZ 101L"]);
  });

  it("preserves explicit suffixes and digits when a shorter target is known", () => {
    const table = html.replace("BLG 113EIntroduction", "BLG 113E Introduction");
    const parsed = parseOfficialEquivalenceTable(table, ["BLG 113", "FIZ 10"]);
    expect(parsed.records.map(record => record.target.normalized)).toEqual(["BLG 113E", "FIZ 101L"]);
  });

  it("separates acronym titles using the exact catalog label", () => {
    const table = html.replace("BLG 113EIntroduction to Computer Engineering", "SBP 126CBS ve Planlama");
    const parsed = parseOfficialEquivalenceTable(table, ["SBP 126E", "FIZ 101L"], new Map([["SBP 126CBS ve Planlama", "SBP 126"]]));
    expect(parsed.records[0].target.normalized).toBe("SBP 126");
  });
  it("recognizes an OBS target joined to a title when the plan lists its English counterpart", () => {
    const table = html.replace("BLG 113EIntroduction to Computer Engineering", "PEM 251CBSe giriş");
    const parsed = parseOfficialEquivalenceTable(table, ["PEM 251E", "FIZ 101L"]);
    expect(parsed.records[0].target.normalized).toBe("PEM 251");
  });

  it("stores unique, verified official records with source metadata", () => {
    const store = getEquivalenceStore();
    expect(store.rules.length).toBeGreaterThan(0);
    expect(new Set(store.rules.map((rule) => rule.id)).size).toBe(store.rules.length);
    expect(store.rules.filter((rule) => rule.active).every((rule) => rule.verified && rule.sourceUrl.startsWith("https://obs.itu.edu.tr/"))).toBe(true);
    expect(store.failures).toEqual([]);
  });
  it("uses newly verified rules only for the selected program and plan", () => {
    const rules = getStoredEquivalenceRules("FZT_LS", 2611);
    expect(rules.find(rule => rule.targetCourseCode === "ATA 121")?.alternatives)
      .toContainEqual(expect.objectContaining({ allOf: ["ATA 101"] }));
    expect(getStoredEquivalenceRules("BLG_LS", 2611)).toEqual([]);
    expect(getStoredEquivalenceRules("PEM_LS", 194).some(r => r.targetCourseCode === "PEM 251")).toBe(true);
  });
});

it("treats missing stored equivalences as empty without a coverage warning", async () => {
  const { getStoredEquivalenceCoverage } = await import("@/lib/curriculum/equivalenceStore");
  expect(typeof getStoredEquivalenceCoverage).toBe("function");
  expect(getStoredEquivalenceCoverage("MISSING_LS", 2611)).toBe("available");
  expect(getStoredEquivalenceCoverage("BLGE_LS", 1562)).toBe("available");
});

it("keeps coverage warnings for actual failures scoped to the selected curriculum", async () => {
  const { getStoredEquivalenceCoverage } = await import("@/lib/curriculum/equivalenceStore");
  const store = getEquivalenceStore();
  const original = [...store.failures];
  try {
    store.failures.push(...[ ["MISSING_LS", 2611], ["BLGE_LS", 1562] ].map(([programCode, planId]) => ({
      programCode: String(programCode), planId: Number(planId), sourceUrl: "https://obs.itu.edu.tr/", attemptedAt: "2026-10-26T00:00:00Z", reason: "HTTP 500",
    })));
    expect(getStoredEquivalenceCoverage("MISSING_LS", 2611)).toBe("unavailable");
    expect(getStoredEquivalenceCoverage("BLGE_LS", 1562)).toBe("incomplete");
    expect(getStoredEquivalenceCoverage("OTHER_LS", 1562)).toBe("available");
    expect(getStoredEquivalenceCoverage("BLGE_LS", 9999)).toBe("available");
  } finally {
    store.failures.splice(0, store.failures.length, ...original);
  }
});


it("loads --targets from an external JSON file instead of the bundled target selection", () => {
  const root = mkdtempSync(join(tmpdir(), "simplify-equivalence-targets-"));
  try {
    for (const file of ["scripts/import-course-equivalences.mjs", "src/lib/itu/request.mjs", "src/lib/itu/courseCode.mjs", "src/lib/itu/equivalence/parser.mjs", "src/lib/itu/equivalence/importState.mjs"]) {
      const destination = join(root, file);
      mkdirSync(dirname(destination), { recursive: true });
      copyFileSync(resolve(file), destination);
    }
    symlinkSync(resolve("node_modules"), join(root, "node_modules"), "dir");
    mkdirSync(join(root, "src/data/itu"), { recursive: true });
    const storePath = join(root, "src/data/itu/equivalences.json");
    const failures = [{ programCode: "OTHER_LS", planId: 99, reason: "HTTP 503" }];
    writeFileSync(storePath, JSON.stringify({ version: 1, generatedAt: null, rules: [], failures }));
    writeFileSync(join(root, "src/data/itu/equivalence-targets.json"), "bundled targets must not be read");
    const externalTargets = join(root, "external-targets.json");
    writeFileSync(externalTargets, "[]");
    const result = spawnSync(process.execPath, [join(root, "scripts/import-course-equivalences.mjs"), `--targets=${externalTargets}`], { encoding: "utf8" });
    expect(result.status, result.stderr).toBe(0);
    expect(JSON.parse(result.stdout)).toMatchObject({ targets: 0, imported: 0 });
    expect(JSON.parse(readFileSync(storePath, "utf8")).failures).toEqual(failures);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
