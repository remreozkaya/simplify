"use client";

import type { ReactNode } from "react";
import PasswordSection from "@/components/auth/PasswordSection";
import PageShell from "@/components/PageShell";
import { useTheme } from "@/components/ThemeToggle";
import PrivacyControls from "@/components/legal/PrivacyControls";
import { useLanguage } from "@/lib/i18n/client";

const panel = "rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900";
const option = "flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 p-2 text-sm font-medium has-checked:border-blue-600 has-checked:bg-blue-50 has-checked:text-blue-700 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 dark:border-slate-700 dark:has-checked:border-blue-400 dark:has-checked:bg-blue-950 dark:has-checked:text-blue-200";

function SettingsSection({ title, icon, children }: {
  title: string;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <details className={`${panel} group mt-4`}>
      <summary className="flex cursor-pointer list-none items-center gap-3 rounded-2xl px-5 py-4 text-sm font-semibold sm:px-6 [&::-webkit-details-marker]:hidden">
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
          {icon}
        </svg>
        {title}
        <svg aria-hidden="true" viewBox="0 0 20 20" className="ml-auto size-5 group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="m5 8 5 5 5-5" />
        </svg>
      </summary>
      {children}
    </details>
  );
}

export default function SettingsPage({ email, canChangePassword, deletionAvailable }: {
  email: string;
  canChangePassword: boolean;
  deletionAvailable: boolean;
}) {
  const { t, language, setLanguage } = useLanguage();
  const { theme, setTheme } = useTheme();

  return (
    <PageShell reading title={t("settings.title")} description={t("settings.description")}>
      <div className={`${panel} divide-y divide-slate-200 px-5 dark:divide-slate-800 sm:px-6`}>
        <fieldset className="min-w-0 py-5">
          <legend className="float-left mb-3 w-full font-semibold">{t("settings.theme")}</legend>
          <div className="clear-both grid grid-cols-2 gap-3">
            {(["light", "dark"] as const).map(value => (
              <label key={value} className={`${option} flex-col`}>
                <input type="radio" name="theme" className="sr-only" value={value}
                  checked={theme === value} onChange={() => setTheme(value)} />
                <span aria-hidden="true" className={`flex h-20 w-full flex-col gap-2 rounded-lg border p-3 ${value === "light" ? "border-slate-200 bg-[#fafafa] text-[#252525]" : "border-slate-700 bg-[#191919] text-[#eee]"}`}>
                  <span className="flex items-center gap-1.5">
                    <span className="size-3 rounded bg-blue-500" />
                    <span className="h-1.5 w-1/3 rounded bg-current" />
                  </span>
                  <span className="h-1 w-2/3 rounded bg-current opacity-30" />
                  <span className="grid flex-1 grid-cols-2 gap-2 opacity-15">
                    <span className="rounded bg-current" /><span className="rounded bg-current" />
                  </span>
                </span>
                {t(`settings.${value}`)}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="min-w-0 py-5">
          <legend className="float-left mb-3 w-full font-semibold">{t("settings.language")}</legend>
          <div className="clear-both grid grid-cols-2 gap-3">
            {(["tr", "en"] as const).map(value => (
              <label key={value} className={option} lang={value}>
                <input type="radio" name="language" value={value} className="accent-blue-600"
                  checked={language === value} onChange={() => setLanguage(value)} />
                {value === "tr" ? "Türkçe" : "English"}
              </label>
            ))}
          </div>
        </fieldset>
      </div>
      <SettingsSection
        title={t(canChangePassword ? "profile.changePassword" : "profile.accountSecurity")}
        icon={<><rect x="5" y="10" width="14" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3" /></>}
      >
        <div className="space-y-4 border-t border-slate-200 p-5 dark:border-slate-800 sm:p-6">
          <p className="text-sm text-slate-600 [overflow-wrap:anywhere] dark:text-slate-300">
            {t("profile.signedInAs", { email })}
          </p>
          <PasswordSection canChangePassword={canChangePassword} />
        </div>
      </SettingsSection>
      <SettingsSection
        title={t("settings.dataPrivacy")}
        icon={<path d="M12 2 4 5v6q0 7 8 11 8-4 8-11V5ZM8 11l3 3 5-5" />}
      >
        <PrivacyControls account deletionAvailable={deletionAvailable} />
      </SettingsSection>
    </PageShell>
  );
}
