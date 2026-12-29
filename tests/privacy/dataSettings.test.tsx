import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { translate } from "@/lib/i18n";
import { legalCopy } from "@/lib/legal/copy";
import { requireUser } from "@/lib/auth/session";
import SettingsRoute from "@/app/(app)/settings/page";

vi.mock("@/lib/auth/session", () => ({
  requireUser: vi.fn(async () => ({ email: "test@example.invalid", app_metadata: { provider: "email" } })),
}));
vi.mock("@/app/(app)/profile/actions", () => ({ changePasswordAction: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));
vi.mock("@/app/privacy/actions", () => ({
  deleteAccountAction: vi.fn(),
  exportAccountAction: vi.fn(),
}));
vi.mock("@/lib/i18n/client", () => ({
  useLanguage: () => ({ language: "tr", t: (key: string) => translate("tr", key) }),
}));

afterEach(() => vi.unstubAllEnvs());

it.each([true, false])("keeps data controls behind login with deletion enabled=%s", async enabled => {
  vi.stubEnv("SUPABASE_SECRET_KEY", enabled ? "fixture" : "");
  const html = renderToStaticMarkup(await SettingsRoute());
  expect(requireUser).toHaveBeenCalledWith("/settings");
  expect(html).toContain(translate("tr", "settings.title"));
  expect(html.match(/<details[^>]*>/g)).toHaveLength(2);
  expect(html).toContain(translate("tr", "profile.changePassword"));
  expect(html).toContain('name="currentPassword"');
  expect(html).not.toMatch(/<details[^>]* open/);
  const copy = legalCopy.tr.controls;
  expect(html).toContain(translate("tr", "settings.dataPrivacy"));
  expect(html).toContain(copy.exportLocal);
  expect(html).toContain(copy.clear);
  expect(html).toContain(copy.exportAccount);
  expect(html).toContain(enabled ? copy.delete : copy.unavailable);
  expect(html.includes('id="privacy-password"')).toBe(enabled);
});

it("shows provider guidance instead of a password form for managed accounts", async () => {
  vi.mocked(requireUser, { partial: true }).mockResolvedValueOnce({
    app_metadata: { provider: "google" },
  });
  const html = renderToStaticMarkup(await SettingsRoute());
  expect(html).toContain(translate("tr", "profile.managedPassword"));
  expect(html).not.toContain('name="currentPassword"');
});
