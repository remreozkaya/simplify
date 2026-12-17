"use client";

import { localizeRuntimeMessage } from "@/lib/i18n";
import { useLanguage } from "@/lib/i18n/client";

type EmailInputProps = {
  error?: string;
  defaultValue?: string;
};

export default function EmailInput({
  error,
  defaultValue,
}: EmailInputProps) {
  const { language, t } = useLanguage();
  return (
    <div>
      <label
        htmlFor="email"
        className="mb-2 block text-sm font-bold text-slate-800 dark:text-slate-100"
      >
        {t("authentication.email")}
      </label>
      <input
        id="email"
        name="email"
        type="email"
        required
        maxLength={254}
        autoComplete="email"
        inputMode="email"
        defaultValue={defaultValue}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? "email-error" : undefined}
        className={`ui-field h-12 text-base transition ${
          error
            ? "border-error focus:border-error focus:ring-error/20"
            : ""
        }`}
        placeholder="you@example.com"
      />
      {error ? (
        <p id="email-error" className="mt-1.5 text-sm text-error">
          {localizeRuntimeMessage(language, error)}
        </p>
      ) : null}
    </div>
  );
}
