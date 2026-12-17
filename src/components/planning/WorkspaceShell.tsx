"use client";

import type { ReactNode } from "react";
import PageShell from "@/components/PageShell";
import { useLanguage } from "@/lib/i18n/client";
import ToolIcon, { toolStyles, type ToolRoute } from "./ToolIcon";

export default function WorkspaceShell({ route, title, description, children }: {
  route: ToolRoute;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  const { t } = useLanguage();
  const { color, hint } = toolStyles[route];
  const header = (
    <header className={`relative mb-5 flex items-center gap-4 overflow-hidden rounded-3xl p-5 sm:mb-6 sm:gap-5 sm:p-7 ${color}`}>
      <span className="hidden size-14 shrink-0 place-items-center rounded-2xl bg-surface text-primary sm:grid">
        <ToolIcon route={route} />
      </span>
      <div className="min-w-0 lg:max-w-[62%]">
        <h1 className="ui-title text-2xl sm:text-3xl">{title}</h1>
        <p className="mt-1.5 text-sm leading-6 text-foreground sm:text-base">{description ?? t(hint)}</p>
      </div>
      <svg aria-hidden="true" viewBox="0 0 300 136" className="pointer-events-none absolute right-0 bottom-0 hidden w-[26%] max-w-80 text-primary lg:block">
        <circle cx="203" cy="67" r="32" fill="#F4AA79" className="dark:hidden" />
        <path d="M204 35a32 32 0 1 0 30 44 32 32 0 0 1-30-44Z" fill="#F4AA79" className="hidden dark:block" />
        <path d="M83 54q9-1 14 7 4-9 14-10m14-15q6 0 10 5 2-6 10-7" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" />
        <path d="M0 136Q66 64 147 94T300 53V136Z" fill="currentColor" opacity=".13" />
        <path d="M66 136Q136 81 195 103T300 80V136Z" fill="currentColor" opacity=".26" />
        <path d="M135 136Q175 111 224 116T300 100V136Z" fill="currentColor" opacity=".56" />
      </svg>
    </header>
  );
  return <PageShell title={title} header={header}>{children}</PageShell>;
}
