import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { createServer } from "vite";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const root = fileURLToPath(new URL("../../..", import.meta.url));
const screenshots = resolve(process.env.AUTH_SCREENSHOTS || "/tmp/simplify-auth-inputs-browser");
await mkdir(screenshots, { recursive: true });
const server = await createServer({ configFile: false, root,
  resolve: { alias: [
    { find: "@/app/auth/actions", replacement: resolve(root, "tests/auth/browser/actions.ts") },
    { find: "@/app/(app)/profile/actions", replacement: resolve(root, "tests/auth/browser/actions.ts") },
    { find: "@/app/privacy/actions", replacement: resolve(root, "tests/auth/browser/actions.ts") },
    { find: "@", replacement: resolve(root, "src") },
    { find: "next/link", replacement: resolve(root, "tests/calendar/browser/nextLink.tsx") },
    { find: "next/navigation", replacement: resolve(root, "tests/auth/browser/navigation.ts") },
  ] },
  oxc: { jsx: { runtime: "automatic" } },
  server: { host: "127.0.0.1", port: 3109, strictPort: true },
});
let browser;
const evidence = [];
try {
  await server.listen();
  browser = await chromium.launch({ headless: true, channel: "chrome" });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  for (const mode of ["signup", "login", "forgot", "reset"]) {
    await page.goto(`http://127.0.0.1:3109/tests/auth/browser/index.html?mode=${mode}`);
    const email = mode === "forgot" ? "invalid-email" : "fixture@example.invalid";
    if (mode !== "reset") await page.locator('input[name="email"]').fill(email);
    if (mode === "signup" || mode === "login" || mode === "reset") await page.locator('input[name="password"]').fill("short");
    if (mode === "signup" || mode === "reset") await page.locator('input[name="confirmPassword"]').fill("different");
    if (mode === "login") await page.locator('input[name="remember"]').check();
    await page.locator('button[type="submit"]').first().click();
    await page.locator('[role="alert"]').first().waitFor();
    // The first assertion is immediately after the action, before any language toggle.
    const beforeToggle = mode === "reset" ? null : await page.locator('input[name="email"]').inputValue();
    evidence.push({ mode, stage: "after failed action before toggle", email: beforeToggle });
    if (mode !== "reset") assert.equal(beforeToggle, email, `${mode}: failed action cleared email before toggle`);
    if (mode !== "forgot") assert.equal(await page.locator('input[name="password"]').inputValue(), "short", `${mode}: failed action cleared password before toggle`);
    if (mode === "login") assert.equal(await page.locator('input[name="remember"]').isChecked(), true, "failed login cleared remember selection");
    let visibleMessage = await page.getByRole("alert").first().innerText();
    for (const target of ["en", "tr"]) {
      await page.getByRole("button", { name: /Dili İngilizce olarak değiştir|Switch language to Turkish/ }).click();
      assert.equal(await page.locator("html").getAttribute("lang"), target);
      await page.waitForFunction(language => document.title === (language === "tr" ? "Simplify · İTÜ Öğrenci Planlayıcısı" : "Simplify · ITU Student Planner"), target);
      assert.match(await page.locator('meta[name="description"]').getAttribute("content"), target === "tr" ? /İTÜ OBS/ : /public ITU OBS/);
      const translatedMessage = await page.getByRole("alert").first().innerText();
      assert.notEqual(translatedMessage, visibleMessage, `${mode}: visible error did not change language`);
      visibleMessage = translatedMessage;
      if (mode !== "reset") assert.equal(await page.locator('input[name="email"]').inputValue(), email);
      if (mode !== "forgot") assert.equal(await page.locator('input[name="password"]').inputValue(), "short");
      if (mode === "signup" || mode === "reset") assert.equal(await page.locator('input[name="confirmPassword"]').inputValue(), "different");
      if (mode === "login") assert.equal(await page.locator('input[name="remember"]').isChecked(), true);
      await page.screenshot({ path: resolve(screenshots, `${mode}-${target}.png`), fullPage: true });
    }
  }
  await context.route("**/api/itu/curriculum/**", route => route.fulfill({ json: { faculties: [], programs: [], plans: [] } }));
  await page.goto("http://127.0.0.1:3109/tests/auth/browser/index.html?mode=profile");
  await page.locator("#main-content").waitFor();
  assert.equal(await page.locator("#privacy-controls, input[name=currentPassword]").count(), 0);
  await page.goto("http://127.0.0.1:3109/tests/auth/browser/index.html?mode=settings");
  const password = page.locator("details").filter({ has: page.locator("input[name=currentPassword]") });
  await password.waitFor();
  assert.equal(await password.locator("form").isVisible(), false);
  await password.locator("summary", { hasText: "Parolayı değiştir" }).click();
  assert.equal(await page.locator("#privacy-controls").isVisible(), false);
  await page.locator('input[name="currentPassword"]').fill("fixture-current");
  await page.locator('input[name="newPassword"]').fill("fixture-next");
  await page.locator('input[name="confirmPassword"]').fill("fixture-next");
  await page.getByRole("button", { name: "Yeni parolayı kaydet", exact: true }).click();
  await page.locator("form").filter({ has: page.locator('input[name="currentPassword"]') }).getByRole("status").waitFor();
  assert.equal(await page.locator("form").filter({ has: page.locator('input[name="currentPassword"]') }).getByRole("status").innerText(), "Parola değiştirildi.");
  for (const name of ["currentPassword", "newPassword", "confirmPassword"]) assert.equal(await page.locator(`input[name="${name}"]`).inputValue(), "");
  await page.getByRole("button", { name: "Dili İngilizce olarak değiştir" }).first().click();
  assert.equal(await page.locator("form").filter({ has: page.locator('input[name="currentPassword"]') }).getByRole("status").innerText(), "Password changed.");
  assert.equal(await password.locator("summary").innerText(), "Change password");
  await page.getByRole("button", { name: /^Show / }).first().click();
  for (const name of ["currentPassword", "newPassword", "confirmPassword"]) assert.equal(await page.locator(`input[name="${name}"]`).inputValue(), "");
  evidence.push({ mode: "settings", stage: "success then language/visibility toggle", passwordsCleared: true });
  await page.goto("http://127.0.0.1:3109/tests/auth/browser/index.html?mode=navigation");
  const trigger = page.locator('nav button[aria-expanded]:not([aria-haspopup])');
  const menu = page.locator('[aria-controls="planning-drawer"]');
  const drawer = page.locator("#planning-drawer");
  const tools = page.locator('section[aria-labelledby="planning-tools"]');
  const brand = page.locator("nav").getByRole("link", { name: "Simplify", exact: true });
  await menu.waitFor();
  assert.equal(await tools.locator("a svg").count(), 7);
  for (const width of [320, 360, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 480 });
    assert.equal(await brand.getAttribute("href"), "/");
    const logo = await brand.locator("svg").boundingBox();
    const menuBox = await menu.boundingBox();
    assert.ok(logo && logo.width >= 96 && logo.x >= menuBox.x + menuBox.width);
    assert.ok(logo.x + logo.width <= (await page.locator("nav button[aria-pressed]").boundingBox()).x);
    assert.equal(await page.locator('nav a[href^="/"]:visible').count(), 1);
    await menu.click();
    await drawer.waitFor();
    const links = drawer.locator("li a");
    assert.deepEqual(await links.evaluateAll(items => items.map(item => item.getAttribute("href"))), [
      "/curriculum", "/semesters", "/semester-planner", "/generator",
      "/weekly-planner", "/graduation-calculator", "/graduation-plan",
    ]);
    await drawer.evaluate(element => Promise.all(element.getAnimations().map(animation => animation.finished)));
    assert.equal((await drawer.boundingBox()).x, 0);
    assert.ok(await drawer.evaluate(element => element.scrollWidth <= element.clientWidth));
    assert.ok(await drawer.evaluate(element => element.scrollHeight <= element.clientHeight));
    await page.screenshot({ path: resolve(screenshots, `drawer-${width}.png`) });
    await page.keyboard.press("Escape");
    await drawer.waitFor({ state: "hidden" });
    assert.ok(await menu.evaluate(button => button === document.activeElement));
    await trigger.focus();
    await page.keyboard.press("Enter");
    const preview = page.locator("#profile-preview");
    await preview.waitFor();
    assert.equal(await preview.locator('a[href="/semesters"]').count(), 0);
    assert.equal(await preview.locator('a[href="/settings"]').count(), 1);
    const box = await preview.boundingBox();
    assert.ok(box && box.x >= 0 && box.x + box.width <= width && box.y + box.height <= 480,
      `Profile preview clipped at ${width}px`);
    await page.keyboard.press("Escape");
    await preview.waitFor({ state: "hidden" });
    assert.ok(await trigger.evaluate(button => button === document.activeElement));
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
  }
  await page.setViewportSize({ width: 1200, height: 900 });
  for (const theme of ["light", "dark"]) {
    if (theme === "dark") await page.locator("nav button[aria-pressed]").click();
    await tools.screenshot({ animations: "disabled", path: resolve(screenshots, `tools-${theme}.png`) });
  }
  await page.goto("http://127.0.0.1:3109/tests/auth/browser/index.html?mode=settings");
  await page.setViewportSize({ width: 360, height: 760 });
  const privacy = page.locator("details").filter({ has: page.locator("#privacy-controls") });
  await privacy.waitFor();
  assert.equal(await page.locator("#privacy-controls").isVisible(), false);
  for (const theme of ["light", "dark"]) {
    await page.locator(`label:has(input[value="${theme}"])`).click();
    assert.equal(await page.locator("nav button[aria-pressed]").getAttribute("aria-pressed"), String(theme === "dark"));
    await page.screenshot({ animations: "disabled", path: resolve(screenshots, `settings-${theme}.png`) });
  }
  await page.locator('input[value="en"]').check();
  assert.equal(await page.locator("h1").innerText(), "Settings");
  await page.locator('input[value="tr"]').check();
  assert.equal(await page.locator("h1").innerText(), "Ayarlar");
  await privacy.locator("summary").click();
  assert.ok(await page.locator("#privacy-controls").isVisible());
  await password.locator("summary").click();
  assert.ok(await password.locator("form").isVisible());
  assert.ok(await page.locator("#privacy-controls").isVisible());
  await password.locator("summary").click();
  assert.equal(await password.locator("form").isVisible(), false);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 360);
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({ result: "passed", evidence, screenshots }, null, 2));
} finally {
  await browser?.close();
  await server.close();
}
