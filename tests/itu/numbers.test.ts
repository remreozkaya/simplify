import { expect, it } from "vitest";
import { firstNumericValue, parseNumericOptions } from "@/lib/itu/curriculum/parsers/numbers";

it("ignores empty alternatives without inventing zero credits", () => {
  expect(parseNumericOptions("3 / / 4 /")).toEqual([3, 4]);
  expect(firstNumericValue("/ 2,5")).toBe(2.5);
  expect(parseNumericOptions(" / ")).toEqual([]);
  expect(parseNumericOptions("0 / 3 / 0")).toEqual([0, 3]);
});
