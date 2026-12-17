"use client";

import Link from "next/link";
import { useLanguage } from "@/lib/i18n/client";

export default function NotFound() {
  const { t } = useLanguage();
  return (
    <main id="main-content" tabIndex={-1} className="grid min-h-[55svh] flex-1 place-items-center bg-background px-4 py-12">
      <section className="ui-panel max-w-lg p-8 text-center sm:p-12">
        <p className="mb-5 font-mono text-6xl font-semibold tracking-tight text-copper">404</p>
        <h1 className="mt-2 ui-title text-2xl sm:text-3xl">{t("errors.notFoundTitle")}</h1>
        <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">{t("errors.notFoundDescription")}</p>
        <Link href="/" className="ui-action mt-6">{t("errors.home")}</Link>
      </section>
    </main>
  );
}
