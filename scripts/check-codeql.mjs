import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const directory = process.argv[2];
const files = readdirSync(directory).filter(name => name.endsWith(".sarif"));
if (!files.length) throw new Error("Missing CodeQL output");
let blocked = 0;
for (const file of files) {
  const { runs } = JSON.parse(readFileSync(join(directory, file), "utf8"));
  if (!runs?.length) throw new Error("Missing analysis");
  for (const { tool, results } of runs) {
    const scores = new Map();
    for (const component of [tool.driver, ...(tool.extensions ?? [])]) {
      for (const rule of component.rules ?? []) {
        const score = Number(rule.properties?.["security-severity"]);
        if (Number.isFinite(score)) scores.set(rule.id, score);
      }
    }
    for (const result of results) {
      const id = result.ruleId ?? result.rule?.id;
      const score = scores.get(id);
      if (score === undefined) console.warn("Unscored result requires manual review");
      if (score >= 7 || (score === undefined && result.level === "error")) blocked++;
    }
  }
}
if (blocked) throw new Error("Blocking CodeQL findings: " + blocked);
