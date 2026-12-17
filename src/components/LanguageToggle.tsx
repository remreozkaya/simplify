"use client";

import { useLanguage } from "@/lib/i18n/client";

export default function LanguageToggle() {
  const { language, setLanguage, t } = useLanguage();
  return (
    <button
      type="button"
      onClick={() => setLanguage(language === "tr" ? "en" : "tr")}
      className="inline-grid size-11 place-items-center rounded-xl text-xs font-semibold text-muted hover:bg-subtle hover:text-foreground focus-visible:outline-primary"
      aria-label={t("language.switch")}
      title={t("language.switch")}
    >
      {language.toUpperCase()}
    </button>
  );
}
