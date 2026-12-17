import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { COURSE_COLOR_STYLES } from "@/lib/calendar/courseColors";

const css = readFileSync("src/app/palette.css", "utf8");

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((start) => {
    const channel = parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

describe.each([":root", ".dark"])("Kıyı %s", (selector) => {
  const rules = css.split(selector)[1].split("}")[0];
  const palette = Object.fromEntries(
    Array.from(rules.matchAll(/--([\w-]+):\s*(#[\da-f]{6});/gi), ([, name, hex]) => [name, hex]),
  );

  function check(text: string, surface: string, minimum = 4.5) {
    const a = luminance(palette[text]);
    const b = luminance(palette[surface]);
    const contrast = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    expect(contrast, `${text} on ${surface}`).toBeGreaterThanOrEqual(minimum);
  }

  it("keeps action labels and status text readable", () => {
    for (const background of ["background", "surface", "selected", "subtle"]) {
      for (const text of ["foreground", "muted", "primary", "copper", "success", "warning", "error", "info"]) {
        check(text, background);
      }
      check("control", background, 3);
    }
    check("on-primary", "primary");
    check("on-primary", "primary-hover");
  });

  it("defines eight distinct course backgrounds with readable text", () => {
    const colors = COURSE_COLOR_STYLES.map(({ block }) => {
      const token = block.split(" ")[0].slice(3);
      check("foreground", token);
      return palette[token];
    });
    expect(new Set(colors).size).toBe(8);
  });
});
