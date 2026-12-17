"use client";

import { ACADEMIC_CHANGE_EVENT } from "@/lib/academic/keys";
import { academicStorage } from "@/lib/academic/storage";

import Link from 'next/link';
import { useSyncExternalStore } from 'react';
import { useProfile } from '@/components/profile/ProfileProvider';
import { CURRICULUM_PROGRESS_STORAGE_KEY } from '@/lib/curriculum/progress';
import { SHARED_TRANSCRIPT_STORAGE_KEY, SHARED_TRANSCRIPT_EVENT } from '@/lib/curriculum/transcriptStore';
import { useLanguage } from '@/lib/i18n/client';
import { getPlanningCompletion, type PlanningRecords } from '@/lib/planning/checklist';
import { GENERATOR_SESSION_STORAGE_KEY, PLANNING_PROGRESS_EVENT } from '@/lib/schedule/session';

const steps = [
  { href: '/profile', label: 'home.setup' },
  { href: '/graduation-calculator', label: 'home.import' },
  { href: '/semester-planner', label: 'navigation.semesterPlanner' },
  { href: '/generator', label: 'navigation.scheduleGenerator' },
  { href: '/weekly-planner', label: 'navigation.weeklyPlanner' },
];
const events = [ACADEMIC_CHANGE_EVENT, 'storage', 'focus', SHARED_TRANSCRIPT_EVENT, PLANNING_PROGRESS_EVENT];
function subscribe(callback: () => void) {
  events.forEach(event => window.addEventListener(event, callback));
  return () => events.forEach(event => window.removeEventListener(event, callback));
}
function snapshot() {
  const read = (key: string) => {
    try { return academicStorage.getItem(key); } catch { return null; }
  };
  return JSON.stringify({
    transcript: read(SHARED_TRANSCRIPT_STORAGE_KEY),
    legacyProgress: read(CURRICULUM_PROGRESS_STORAGE_KEY),
    weeklyPrograms: read('simplify-weekly-programs'),
    generatorSession: read(GENERATOR_SESSION_STORAGE_KEY),
  } satisfies PlanningRecords);
}
const serverSnapshot = () => null;

type Translator = (key: string, parameters?: Record<string, string | number>) => string;

export function PlanningChecklistView({ completed, t }: { completed: boolean[]; t: Translator }) {
  const count = steps.filter((_, index) => completed[index]).length;
  if (count === steps.length) return null;
  const next = steps.findIndex((_, index) => !completed[index]);
  const progress = t('home.planningProgress', { completed: count, total: steps.length });
  return (
    <section aria-labelledby="planning-workflow" className="ui-panel min-w-0 p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 id="planning-workflow" className="ui-heading">{t("home.workflow")}</h2>
        <span aria-hidden="true" className="font-mono text-sm font-semibold text-primary">{count}/{steps.length}</span>
      </div>
      <p className="sr-only" aria-live="polite">{progress}</p>
      <div role="progressbar" aria-label={t("home.workflow")} aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={count} aria-valuetext={progress} className="my-4 h-1.5 overflow-hidden rounded-full bg-subtle">
        <div className="h-full rounded-full bg-primary motion-safe:transition-[width]" style={{ width: `${count / steps.length * 100}%` }} />
      </div>
      <ol className="-mx-2 space-y-1">
        {steps.map((step, index) => {
          const done = Boolean(completed[index]);
          const active = index === next;
          return (
            <li key={step.href}>
              <Link href={step.href} aria-current={active ? "step" : undefined}
                className={`flex min-h-11 items-center gap-3 rounded-xl px-2 py-2 text-sm hover:bg-subtle ${active ? "bg-selected font-semibold text-primary" : "text-muted"}`}>
                <span aria-hidden="true" className={`grid size-6 shrink-0 place-items-center rounded-full text-xs font-semibold ${done ? "bg-success/10 text-success" : active ? "bg-primary text-on-primary" : "border border-control"}`}>
                  {done ? "✓" : index + 1}
                </span>
                <span>
                  {done && <span className="sr-only">{t("home.planningCompleted")} </span>}
                  {active && <span className="block text-xs font-medium">{t("home.planningNext")}</span>}
                  {t(step.label)}
                </span>
                {active && <span aria-hidden="true" className="ml-auto">→</span>}
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export default function PlanningChecklist() {
  const { profile } = useProfile();
  const { t } = useLanguage();
  const stored = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  // Wait for browser records before showing progress to avoid a flash of incomplete tasks.
  if (stored === null) return null;
  return <PlanningChecklistView completed={getPlanningCompletion(profile, JSON.parse(stored) as PlanningRecords)} t={t} />;
}
