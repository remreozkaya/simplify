import Link from "next/link";
import { useLanguage } from "@/lib/i18n/client";

export default function ProfilePrompt({
  tool,
}: {
  tool: "semesterPlanner" | "graduationCalculator" | "graduationPlan";
}) {
  const { t } = useLanguage();
  return (
    <section className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-amber-950 sm:p-6 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">
      <h2 className="text-xl font-semibold">{t(`${tool}.completeProfile`)}</h2>
      <p className="mt-2 text-sm leading-6">{t(`${tool}.completeProfileDescription`)}</p>
      <Link
        href="/profile"
        className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-on-primary hover:bg-primary-hover"
      >
        {t("graduationCalculator.openProfile")}
      </Link>
    </section>
  );
}
