"use client";

import { localizeRuntimeMessage } from "@/lib/i18n";
import { useLanguage } from "@/lib/i18n/client";

type AuthMessageProps = {
  message?: string;
  tone?: "error" | "success" | "info";
};

const toneClasses = {
  error: "border-error/35 bg-error/5 text-error",
  success: "border-success/35 bg-success/5 text-success",
  info: "border-info/35 bg-info/5 text-info",
};

export default function AuthMessage({
  message,
  tone = "error",
}: AuthMessageProps) {
  const { language } = useLanguage();
  if (!message) return null;
  return (
    <div
      className={`rounded-xl border px-3.5 py-3 text-sm leading-5 ${toneClasses[tone]}`}
      role={tone === "error" ? "alert" : "status"}
      aria-live="polite"
    >
      {localizeRuntimeMessage(language, message)}
    </div>
  );
}
