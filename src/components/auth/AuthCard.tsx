"use client";

import Bosphorus from "@/components/planning/Bosphorus";
import Link from "next/link";
import BrandMark from "@/components/BrandMark";

import LanguageToggle from "@/components/LanguageToggle";
import ThemeToggle from "@/components/ThemeToggle";
import { useLanguage } from "@/lib/i18n/client";

type AuthCardProps = {
  description?: React.ReactNode;
  titleKey: string;
  children: React.ReactNode;
};

export default function AuthCard({
  description,
  titleKey,
  children,
}: AuthCardProps) {
  const { t } = useLanguage();
  return (
    <main id="main-content" tabIndex={-1} className="auth-shell relative grid flex-1 place-items-center bg-background px-4 py-6 sm:px-6 sm:py-10">
      <div className="w-full min-w-0 max-w-[480px] lg:max-w-[980px]">
        <div className="mb-4 flex items-center justify-between px-1">
          <Link
            href="/login"
            className="flex items-center gap-2 text-xl font-semibold tracking-tight text-slate-950 focus-visible:rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600 dark:text-white"
            aria-label={t("authentication.home")}
          >
            <BrandMark />
            Simplify
          </Link>
          <div className="flex">
            <ThemeToggle />
            <LanguageToggle />
          </div>
        </div>

        <div className="ui-panel grid overflow-hidden lg:grid-cols-[1fr_1.05fr]">
          <div className="hidden flex-col bg-selected lg:flex">
            <div className="px-10 pt-12 pb-6">
              <p className="max-w-sm text-4xl leading-tight font-semibold tracking-tight">{t("workspace.intro")}</p>
              <p className="mt-4 max-w-xs leading-7 text-muted">{t("home.description")}</p>
            </div>
            <Bosphorus compact />
          </div>
          <section className="min-w-0 self-center p-5 sm:p-9 lg:p-11">
            <header className="mb-7">
              <h1 className="ui-title text-2xl sm:text-3xl">
                {t(titleKey)}
              </h1>
              {description ? (
                <p className="mt-3 break-words text-sm leading-6 text-slate-600 dark:text-slate-300">
                  {description}
                </p>
              ) : null}
            </header>
            {children}
          </section>
        </div>
      </div>
    </main>
  );
}
