import Link from "next/link";
import { useLanguage } from "@/lib/i18n/client";

export default function ProfilePrompt({
  tool,
}: {
  tool: "semesterPlanner" | "graduationCalculator" | "graduationPlan";
}) {
  const { t } = useLanguage();
  return (
    <section className="ui-panel mx-auto max-w-2xl p-6 text-center sm:my-10 sm:p-10">
      <h2 className="text-xl font-semibold tracking-tight">{t(`${tool}.completeProfile`)}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">{t(`${tool}.completeProfileDescription`)}</p>
      <Link
        href="/profile"
        className="ui-action mt-4"
      >
        {t("graduationCalculator.openProfile")}
      </Link>
    </section>
  );
}
