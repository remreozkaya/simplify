"use client";

import { useLanguage } from "@/lib/i18n/client";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { t } = useLanguage();
  return (
    <main id="main-content" tabIndex={-1} className="grid min-h-[55svh] flex-1 place-items-center bg-background px-4 py-12">
      <section className="ui-panel max-w-lg border-t-4 border-t-error p-8 text-center sm:p-12">
        <h1 className="ui-title text-2xl sm:text-3xl">{t("errors.unexpectedTitle")}</h1>
        <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">{t("errors.unexpectedDescription")}</p>
        <button type="button" onClick={reset} className="ui-action mt-6">{t("errors.tryAgain")}</button>
      </section>
    </main>
  );
}
