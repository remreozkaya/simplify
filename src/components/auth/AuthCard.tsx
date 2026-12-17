"use client";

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
    <main id="main-content" tabIndex={-1} className="auth-shell relative grid flex-1 place-items-center bg-background px-4 py-10 sm:px-6 sm:py-16">
      <div className="relative w-full max-w-[440px]">
        <div className="mb-6 flex items-center justify-between px-1">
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

        <section className="ui-panel p-5 sm:p-8">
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
    </main>
  );
}
