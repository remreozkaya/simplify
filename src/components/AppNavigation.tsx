"use client";

import Link from "next/link";
import ToolIllustration from "@/components/ToolIllustration";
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
          className="absolute right-0 max-h-[calc(100dvh-5rem)] overflow-y-auto top-[calc(100%+10px)] z-50 w-72 max-w-[calc(100vw-2rem)] break-words rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-xl dark:border-slate-700 dark:bg-slate-900"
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
          <Link
            href="/semesters"
            onClick={() => setOpen(false)}
            className="mt-3 block text-sm font-semibold text-blue-700 hover:underline dark:text-blue-300"
          >
            {t("navigation.semesters")}
          </Link>
          <Link
            href="/profile/data"
            onClick={() => setOpen(false)}
            className="mt-3 block text-sm font-semibold text-blue-700 hover:underline dark:text-blue-300"
          >
            {t("navigation.dataPrivacy")}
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
  const drawer = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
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
      <div className="flex items-center gap-1 px-2 py-2 sm:gap-3 sm:px-5 lg:px-7">
        <button
          type="button"
          aria-label={t("navigation.openMenu")}
          aria-controls="planning-drawer"
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => {
            drawer.current?.showModal();
            setOpen(true);
          }}
          className="grid size-11 shrink-0 place-items-center rounded-xl text-slate-800 hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800"
        >
          <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M3 5h18M3 12h18M3 19h18" />
          </svg>
        </button>
        <dialog
          ref={drawer}
          id="planning-drawer"
          aria-labelledby="drawer-title"
          onClose={() => setOpen(false)}
          onClick={event => {
            if (event.target === event.currentTarget) drawer.current?.close();
          }}
          className="fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-[22rem] max-w-[90vw] bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-black/40 dark:bg-slate-950 dark:text-white"
        >
          <div className="min-h-full">
            <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-2 dark:border-slate-800">
              <button
                type="button"
                aria-label={t("navigation.closeMenu")}
                onClick={() => drawer.current?.close()}
                className="grid size-11 place-items-center rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <svg viewBox="0 0 24 24" className="size-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <path d="m5 5 14 14M19 5 5 19" />
                </svg>
              </button>
              <h2 id="drawer-title" className="font-semibold">{t("home.tools")}</h2>
            </div>
            <ul className="space-y-1 p-3">
              {planningTools.filter(tool => tool.href !== "/semesters").map(tool => (
                <li key={tool.href}>
                  <Link
                    href={tool.href}
                    aria-current={pathname.startsWith(tool.href) ? "page" : undefined}
                    onClick={() => drawer.current?.close()}
                    className="flex min-h-14 items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold hover:bg-slate-100 aria-[current=page]:bg-blue-50 aria-[current=page]:text-blue-700 dark:hover:bg-slate-800 dark:aria-[current=page]:bg-blue-950 dark:aria-[current=page]:text-blue-200"
                  >
                    <ToolIllustration href={tool.href} className="w-12 shrink-0" />
                    {t(tool.label)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </dialog>
        <Link
          href="/"
          className="flex items-center gap-2 text-lg font-semibold tracking-tight text-slate-950 dark:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600"
        >
          <BrandMark />
          <span className="max-[360px]:sr-only">Simplify</span>
        </Link>
        <div className="ml-auto flex items-center gap-1">
          <ThemeToggle />
          <LanguageToggle />
          <ProfileControl />
        </div>
      </div>
    </nav>
  );
}
