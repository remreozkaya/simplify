import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

import {
  applyLanguagePreference,
  DEFAULT_LANGUAGE,
  formatDate,
  formatCredits,
  formatNumber,
  LANGUAGE_STORAGE_KEY,
  localizedAcademicName,
  offeringDisplayName,
  resolveLanguage,
  translate,
} from "@/lib/i18n";
import { translations } from "@/lib/i18n/translations";
import { legalCopy, legalSections } from "@/lib/legal/copy";

function keys(value: unknown, prefix = ""): string[] {
  if (!value || typeof value !== "object") return [prefix];
  return Object.entries(value).flatMap(([key, nested]) =>
    keys(nested, prefix ? `${prefix}.${key}` : key),
  );
}

describe("Turkish and English localization", () => {
  it("uses Turkish by default without replacing a valid saved preference", () => {
    expect(DEFAULT_LANGUAGE).toBe("tr");
    expect(resolveLanguage(undefined)).toBe("tr");
    expect(resolveLanguage("en")).toBe("en");
    expect(resolveLanguage("tr")).toBe("tr");
  });

  it("persists language and updates document language independently of theme", () => {
    const root = { lang: "tr", className: "dark" };
    const saved = new Map<string, string>([["simplify-theme", "dark"]]);
    applyLanguagePreference("en", root, {
      setItem: (key, value) => saved.set(key, value),
    });
    expect(root).toEqual({ lang: "en", className: "dark" });
    expect(saved.get(LANGUAGE_STORAGE_KEY)).toBe("en");
    expect(saved.get("simplify-theme")).toBe("dark");
  });

  it("keeps translation namespaces complete in both languages", () => {
    expect(keys(translations.tr).sort()).toEqual(keys(translations.en).sort());
    expect(translate("tr", "navigation.curriculum")).toBe("Müfredat");
    expect(translate("en", "academicPrograms.doubleMajor")).toBe(
      "Double Major",
    );
  });

  it("has nonempty text and matching interpolation placeholders at every leaf", () => {
    for (const key of keys(translations.tr)) {
      const tr = translate("tr", key);
      const en = translate("en", key);
      expect(tr.trim(), `tr.${key}`).not.toBe("");
      expect(en.trim(), `en.${key}`).not.toBe("");
      const placeholders = (value: string) =>
        [...value.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
      expect(placeholders(tr), key).toEqual(placeholders(en));
    }
  });

  it("resolves every runtime-constructed planner status key", () => {
    for (const language of ["tr", "en"] as const) {
      for (const status of ["confirmed", "conditional", "unknown"] as const) {
        const key = `semesterPlanner.eligibility_${status}`;
        expect(translate(language, key)).not.toBe(key);
      }
      for (const status of ["available", "unavailable", "unknown"] as const) {
        const key = `semesterPlanner.availability_${status}`;
        expect(translate(language, key)).not.toBe(key);
      }
    }
  });

  it("keeps bilingual legal copy and document sections populated", () => {
    expect(keys(legalCopy.tr).sort()).toEqual(keys(legalCopy.en).sort());
    for (const language of ["tr", "en"] as const) {
      for (const document of ["privacy", "storage", "terms", "requests"] as const) {
        const sections = legalSections(document, language);
        expect(sections.length).toBeGreaterThan(0);
        for (const section of sections) {
          expect(section.title.trim()).not.toBe("");
          expect(section.paragraphs.length).toBeGreaterThan(0);
          for (const paragraph of section.paragraphs) expect(paragraph.trim()).not.toBe("");
        }
        expect(sections.length).toBe(legalSections(document, language === "tr" ? "en" : "tr").length);
      }
    }
  });

  it("resolves translation keys referenced by the interface", () => {
    const knownKeys = new Set(keys(translations.tr));
    const namespaces = new Set(Object.keys(translations.tr));
    const missing: string[] = [];
    function visitDirectory(directory: string) {
      for (const entry of readdirSync(directory, { withFileTypes: true })) {
        const path = join(directory, entry.name);
        if (entry.isDirectory()) visitDirectory(path);
        else if (/\.[cm]?[jt]sx?$/.test(entry.name)) {
          const source = ts.createSourceFile(
            path,
            readFileSync(path, "utf8"),
            ts.ScriptTarget.Latest,
            true,
          );
          function visit(node: ts.Node) {
            if (
              ts.isStringLiteral(node) &&
              namespaces.has(node.text.split(".")[0]) &&
              node.text.includes(".") &&
              !knownKeys.has(node.text)
            ) {
              missing.push(`${path}: ${node.text}`);
            }
            ts.forEachChild(node, visit);
          }
          visit(source);
        }
      }
    }
    visitDirectory(join(process.cwd(), "src/app"));
    visitDirectory(join(process.cwd(), "src/components"));
    visitDirectory(join(process.cwd(), "src/lib"));
    expect(missing).toEqual([]);
  });

  it("formats decimals and dates by locale without changing their values", () => {
    expect(formatNumber("tr", 3.5, { minimumFractionDigits: 2 })).toBe("3,50");
    expect(formatNumber("en", 3.5, { minimumFractionDigits: 2 })).toBe("3.50");
    expect(formatDate("tr", "2026-09-03T00:00:00Z", { timeZone: "UTC" })).toBe(
      "03.09.2026",
    );
  });

  it("keeps Turkish day and month padded without overriding explicit formats", () => {
    const date = new Date(2026, 0, 2, 12);
    expect(formatDate("tr", date)).toBe("02.01.2026");
    expect(formatDate("tr", date, { month: "long" })).toBe("Ocak");
    const options = { dateStyle: "short", timeStyle: "short" } as const;
    expect(formatDate("tr", date, options)).toBe(new Intl.DateTimeFormat("tr-TR", options).format(date));
    expect(formatDate("en", date)).toBe(new Intl.DateTimeFormat("en").format(date));
  });

  it.each([
    [0, "0.00"],
    [3, "3.00"],
    [3.5, "3.50"],
    [3.125, "3.13"],
    [1234.5, "1234.50"],
  ])("formats %s credits with a decimal point and exactly two digits", (value, expected) => {
    expect(formatCredits(value)).toBe(expected);
    for (const language of ["tr", "en"] as const) {
      expect(translate(language, "weeklyPlanner.localCredits", { credits: formatCredits(value) })).toContain(expected);
    }
  });

  it("uses the official academic-name fallback chain and typed suffixes", () => {
    expect(
      localizedAcademicName(
        { nameTr: "Ekonomi", nameEn: "Economics", code: "ECN" },
        "en",
      ),
    ).toBe("Economics");
    expect(
      localizedAcademicName({ nameTr: "Ekonomi", code: "ECN" }, "en"),
    ).toBe("Economics");
    expect(localizedAcademicName({ code: "ECN" }, "tr")).toBe("ECN");
    expect(
      offeringDisplayName(
        {
          nameTr: "Ekonomi (İngilizce) Lisans",
          nameEn: "Economics (English)",
          planType: "cap",
        },
        "en",
      ),
    ).toBe("Economics (English) – Double Major");
    expect(
      offeringDisplayName(
        { nameTr: "Ekonomi (Yandal)", planType: "yandal" },
        "tr",
      ),
    ).toBe("Ekonomi – Yandal");
  });

  it("falls back to available official source names when a localized name is empty", () => {
    expect(localizedAcademicName({ nameEn: "", nameTr: "Ekonomi", code: "ECN" }, "en")).toBe("Economics");
    expect(localizedAcademicName({ nameEn: "  ", nameTr: "Ekonomi", code: "ECN" }, "en")).toBe("Economics");
    expect(localizedAcademicName({ nameEn: "", nameTr: "", name: "Ekonomi", code: "ECN" }, "tr")).toBe("Ekonomi");
  });
});
