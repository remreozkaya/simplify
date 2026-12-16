import { expect, it, vi } from "vitest";
import { readStoredCurriculumCatalog } from "@/lib/itu/curriculum/catalogStore";
import { getLocalCreditIndex } from "@/lib/itu/curriculum/localCredits";

const files = vi.hoisted(() => ({ stat: vi.fn(), readFile: vi.fn() }));
vi.mock("node:fs/promises", () => files);

it("shares concurrent reads and credit indexes, refreshes imports and retries failed reads", async () => {
  const json = (credit: string) => JSON.stringify({
    version: 1, faculties: [{ name: "Science", nameEn: "Science" }], programs: [{}],
    plans: [{ courses: [{ kind: "course", code: "MAT 101", credit }] }],
  });
  files.stat.mockResolvedValue({ mtimeMs: 1 });
  files.readFile.mockResolvedValue(json("3"));
  const [one, two] = await Promise.all([readStoredCurriculumCatalog(), readStoredCurriculumCatalog()]);
  expect(files.readFile).toHaveBeenCalledTimes(1);
  expect(one).toBe(two);
  expect(getLocalCreditIndex(one!)).toBe(getLocalCreditIndex(two!));
  expect(getLocalCreditIndex(one!).get("MAT 101")).toBe(3);

  files.stat.mockResolvedValue({ mtimeMs: 2 });
  files.readFile.mockResolvedValueOnce("{").mockResolvedValue(json("4"));
  expect(await readStoredCurriculumCatalog()).toBeNull();
  const updated = await readStoredCurriculumCatalog();
  expect(getLocalCreditIndex(updated!).get("MAT 101")).toBe(4);
});
