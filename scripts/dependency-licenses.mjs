import { readFile, writeFile } from "node:fs/promises";

const inventory = new URL("../docs/legal/DEPENDENCY-LICENSES.json", import.meta.url);
const lock = JSON.parse(await readFile(new URL("../package-lock.json", import.meta.url), "utf8"));
const packages = Object.entries(lock.packages).filter(([path]) => path).map(([path, pkg]) => ({
  name: pkg.name ?? path.split("node_modules/").at(-1),
  version: pkg.version,
  license: pkg.license ?? "UNKNOWN",
  path,
}));

if (process.argv.includes("--write")) {
  await writeFile(inventory, JSON.stringify({
    checkedAt: new Date().toISOString().slice(0, 10),
    scope: "package-lock.json metadata including development and optional packages. Distribution and asset notices require separate review.",
    packages,
  }, null, 2) + "\n");
} else {
  const stored = JSON.parse(await readFile(inventory, "utf8"));
  if (JSON.stringify(stored.packages) !== JSON.stringify(packages)) {
    console.error("License inventory differs from package-lock.json. Run npm run licenses:refresh and review the diff.");
    process.exitCode = 1;
  }
}
