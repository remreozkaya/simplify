"use client";

import Link from "next/link";
import { useLanguage } from "@/lib/i18n/client";

export default function NotFound() {
  const { t } = useLanguage();
  return (
    <main id="main-content" tabIndex={-1} className="grid min-h-[55svh] flex-1 place-items-center bg-slate-50 px-4 py-12 dark:bg-slate-950">
      <section className="max-w-lg ui-panel p-8 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <p className="text-sm font-semibold text-primary">404</p>
        <h1 className="mt-2 text-3xl font-semibold text-slate-950 dark:text-white">{t("errors.notFoundTitle")}</h1>
        <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">{t("errors.notFoundDescription")}</p>
        <Link href="/" className="ui-action mt-6">{t("errors.home")}</Link>
      </section>
    </main>
  );
}
