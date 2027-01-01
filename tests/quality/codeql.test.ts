import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";

it("requires CodeQL evidence and blocks high and critical driver or extension findings", () => {
  const dir = mkdtempSync(join(tmpdir(), "simplify-sarif-"));
  const run = () => spawnSync(process.execPath, ["scripts/check-codeql.mjs", dir]).status;
  try {
    expect(run()).not.toBe(0);
    for (const score of [6.9, 7, 9.8]) {
      const rules = [{id:"sample", properties:{"security-severity": String(score)}}];
      const tool = score === 7 ? { driver:{}, extensions:[{rules}] } : { driver:{rules} };
      const runs = [{tool, results:[{ruleId:"sample"}]}];
      writeFileSync(join(dir,"test.sarif"), JSON.stringify({runs}));
      expect(run()).toBe(score >= 7 ? 1 : 0);
    }
  } finally {
    rmSync(dir, {recursive:true, force:true});
  }
});
