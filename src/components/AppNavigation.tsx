"use client";

import Link from "next/link";
import BrandMark from "@/components/BrandMark";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { planningTools } from "@/lib/navigation";
import { logoutAction } from "@/app/auth/actions";
import ThemeToggle from "@/components/ThemeToggle";
import LanguageToggle from "@/components/LanguageToggle";
import { useProfile } from "@/components/profile/ProfileProvider";
import {
  isProfileComplete,
  profileFullName,
  profileInitials,
} from "@/lib/profile/types";
import { orderedEnrollments } from "@/lib/profile/validation";
import { useLanguage } from "@/lib/i18n/client";
import { localizedAcademicName } from "@/lib/i18n";

function UserIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
      <path
        d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm7 8a7 7 0 0 0-14 0"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function ProfileControl() {
  const { profile } = useProfile();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const complete = isProfileComplete(profile);
  const initials = profileInitials(profile);
  const enrollments = orderedEnrollments(profile.programEnrollments);
  const { language, t } = useLanguage();
  const enrollmentLabel = (type: (typeof enrollments)[number]["type"]) =>
    t(
      type === "main"
        ? "academicPrograms.main"
        : type === "double-major"
          ? "academicPrograms.doubleMajor"
          : "academicPrograms.minor",
    );

  useEffect(() => {
    if (!open) return;
    function dismiss(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [open]);

  return (
    <div
      ref={containerRef}
      className="relative"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          triggerRef.current?.focus();
          setOpen(false);
        }
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-label={t("navigation.profilePreview")}
        aria-controls={open ? "profile-preview" : undefined}
        aria-expanded={open}
        className="inline-grid size-11 place-items-center rounded-xl border border-slate-200 bg-white font-semibold text-slate-700 transition hover:border-blue-300 hover:text-blue-700 dark:hover:text-blue-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
      >
        {initials ? (
          <span className="text-xs" aria-hidden="true">
            {initials}
          </span>
        ) : (
          <UserIcon />
        )}
      </button>

      {open ? (
        <div
          id="profile-preview"
          role="region"
          aria-label={t("navigation.profilePreview")}
          className="absolute -right-12 xl:right-0 max-h-[calc(100dvh-5rem)] overflow-y-auto top-[calc(100%+10px)] z-50 w-72 max-w-[calc(100vw-2rem)] break-words rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-xl dark:border-slate-700 dark:bg-slate-900"
        >
          {complete ? (
            <>
              <p className="font-semibold text-slate-950 dark:text-white">
                {profileFullName(profile)}
              </p>
              {profile.nickname ? (
                <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
                  {profile.nickname}
                </p>
              ) : null}
              <div className="mt-3 space-y-2">
                {enrollments.map((enrollment) => (
                  <div key={enrollment.id} className="text-xs">
                    <span className="font-semibold text-blue-700 dark:text-blue-300">
                      {enrollmentLabel(enrollment.type)}
                    </span>
                    <span className="block truncate text-slate-600 dark:text-slate-300">
                      {localizedAcademicName(
                        {
                          name: enrollment.programName,
                          nameTr: enrollment.programNameTr,
                          nameEn: enrollment.programNameEn,
                        },
                        language,
                      )}
                    </span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <>
              <p className="font-semibold text-slate-950 dark:text-white">
                {t("navigation.profileIncomplete")}
              </p>
            </>
          )}
          <Link
            href="/profile"
            className="mt-4 inline-flex text-sm font-semibold text-blue-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:text-blue-300"
          >
            {t("navigation.viewProfile")}
          </Link>
          <form action={logoutAction} className="mt-3">
            <button
              type="submit"
              className="text-sm font-semibold text-red-600 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:text-red-400"
            >
              {t("navigation.logout")}
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
}

export default function AppNavigation() {
  const pathname = usePathname();
  const { t } = useLanguage();

  return (
    <nav
      className="app-navigation sticky top-0 z-50 border-b border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-950/95"
      aria-label={t("navigation.primary")}
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded focus:bg-white focus:p-3 focus:text-blue-700"
      >
        {t("navigation.skipContent")}
      </a>
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="flex items-center gap-2 text-lg font-semibold tracking-tight text-slate-950 dark:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600"
        >
          <BrandMark />
          <span className="max-[360px]:sr-only">Simplify</span>
        </Link>
        <div className="hidden flex-1 gap-1 text-sm font-semibold text-slate-600 dark:text-slate-300 xl:flex">
          {planningTools.map((link) => {
            const active = pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={`shrink-0 inline-flex min-h-11 items-center rounded-lg px-2 py-2 transition ${active ? "bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-200" : "hover:bg-slate-100 hover:text-slate-950 dark:hover:bg-slate-800 dark:hover:text-white"}`}
              >
                {t(link.label)}
              </Link>
            );
          })}
        </div>
        <div className="ml-auto flex items-center gap-1">
          <ThemeToggle />
          <LanguageToggle />
          <ProfileControl />
          <details className="group xl:hidden" onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.currentTarget.open = false;
              event.currentTarget.querySelector("summary")?.focus();
            }
          }} onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
          }}>
            <summary className="grid size-11 list-none place-items-center rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 [&::-webkit-details-marker]:hidden">
              <span className="sr-only">{t("navigation.primary")}</span>
              <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
            </summary>
            <div className="absolute left-4 right-4 top-[calc(100%+8px)] grid max-h-[calc(100dvh-5rem)] gap-1 overflow-y-auto rounded-xl border border-slate-200 bg-white p-2 shadow-lg dark:border-slate-700 dark:bg-slate-900 sm:grid-cols-2">
              {planningTools.map(link => <Link key={link.href} href={link.href} aria-current={pathname.startsWith(link.href) ? "page" : undefined} onClick={(event) => event.currentTarget.closest("details")?.removeAttribute("open")} className={`flex min-h-11 items-center rounded-lg px-3 py-3 text-sm font-medium ${pathname.startsWith(link.href) ? "bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-200" : "text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"}`}>{t(link.label)}</Link>)}
            </div>
          </details>
        </div>
      </div>
    </nav>
  );
}
