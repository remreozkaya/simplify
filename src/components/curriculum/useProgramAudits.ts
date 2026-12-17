"use client";

import { useEffect, useMemo, useState } from "react";
import { academicStorage } from "@/lib/academic/storage";
import { responseJson } from "@/lib/http/responseJson";
import { useProfile } from "@/components/profile/ProfileProvider";
import { applyTranscriptImport } from "@/lib/curriculum/graduation";
import { CURRICULUM_PROGRESS_STORAGE_KEY, parseCurriculumProgress, persistCurriculumProgress } from "@/lib/curriculum/progress";
import { parseSavedCurriculum, SAVED_CURRICULUM_STORAGE_KEY } from "@/lib/curriculum/selection";
import { loadSharedTranscript, persistSharedTranscript, SHARED_TRANSCRIPT_STORAGE_KEY, transcriptParseResult } from "@/lib/curriculum/transcriptStore";
import type {
  CurriculumProgress,
  TranscriptCourseRecord,
} from "@/lib/curriculum/types";
import { type ProgramEnrollment } from "@/lib/profile/types";
import { orderedEnrollments } from "@/lib/profile/validation";
import type {
  ItuCurriculum,
  ItuUndergraduateProgram,
} from "@/lib/itu/curriculum/types";
import { loadSemesterReference } from "@/lib/curriculum/semesterReference";
import { groupCurriculum } from "@/lib/curriculum/grouping";

export type ProgramAudit = {
  enrollment: ProgramEnrollment;
  curriculum: ItuCurriculum;
  reference?: ItuCurriculum;
  program: ItuUndergraduateProgram | null;
  progress: CurriculumProgress;
};

export function withoutTranscriptCopy(
  progress: CurriculumProgress,
): CurriculumProgress {
  return { ...progress, importedCourses: [] };
}

export function useProgramAudits(view: "calculator" | "plan") {
  const { profile } = useProfile();
  const configuredEnrollments = useMemo(
    () => orderedEnrollments(profile.programEnrollments),
    [profile.programEnrollments],
  );
  const [audits, setAudits] = useState<ProgramAudit[]>([]);
  const [activeEnrollmentId, setActiveEnrollmentId] = useState("");
  const [sharedTranscript, setSharedTranscript] = useState<
    TranscriptCourseRecord[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const saved = parseSavedCurriculum(
      academicStorage.getItem(SAVED_CURRICULUM_STORAGE_KEY),
    );
    const enrollments = configuredEnrollments.length
      ? configuredEnrollments
      : saved
        ? [
            {
              id: "legacy-main",
              type: "main" as const,
              facultyId: "",
              facultyName: "Faculty requires review",
              educationLevel: "undergraduate" as const,
              planType: "undergraduate" as const,
              programCode: saved.programCode,
              programName: saved.programCode,
              curriculumPlanId: saved.planId,
              curriculumPlanName: `Plan ${saved.planId}`,
            },
          ]
        : [];
    if (!enrollments.length) {
      const frame = requestAnimationFrame(() => setLoading(false));
      return () => cancelAnimationFrame(frame);
    }

    const controller = new AbortController();
    void Promise.all(
      enrollments.map(async (enrollment) => {
        const { signal } = controller;
        const [{ curriculum }, reference] = await Promise.all([
          fetch(
            `/api/itu/curriculum/${enrollment.curriculumPlanId}?programCode=${encodeURIComponent(enrollment.programCode)}&planType=${enrollment.planType}${enrollment.primaryProgramCode ? `&primaryProgramCode=${encodeURIComponent(enrollment.primaryProgramCode)}` : ""}`,
            { signal },
          ).then(response => responseJson<{ curriculum: ItuCurriculum }>(response)),
          view === "plan" && enrollment.planType === "cap"
            ? loadSemesterReference(enrollment.programCode, signal)
            : undefined,
        ]);
        return { curriculum: view === "calculator" ? groupCurriculum(curriculum) : curriculum, reference };
      }),
    )
      .then((curriculumResponses) => {
        if (controller.signal.aborted) return;
        const stored = curriculumResponses.map(({ curriculum }) =>
          parseCurriculumProgress(
            academicStorage.getItem(CURRICULUM_PROGRESS_STORAGE_KEY),
            curriculum.planId,
          ),
        );
        const loadedTranscript = loadSharedTranscript(
          academicStorage.getItem(SHARED_TRANSCRIPT_STORAGE_KEY),
          academicStorage.getItem(CURRICULUM_PROGRESS_STORAGE_KEY),
        );
        const transcript = loadedTranscript.courses;
        if (view === "calculator" && loadedTranscript.migrated) persistSharedTranscript(transcript);
        const parsed = transcriptParseResult(transcript);
        const nextAudits = curriculumResponses.map(({ curriculum, reference }, index) => {
          const evaluated = transcript.length
            ? applyTranscriptImport(curriculum, stored[index], parsed).progress
            : stored[index];
          const progress = withoutTranscriptCopy(evaluated);
          if (view === "calculator") persistCurriculumProgress(progress);
          const enrollment = enrollments[index];
          return {
            enrollment,
            curriculum,
            reference,
            progress,
            program: {
              id: `${enrollment.facultyId}:${enrollment.planType}:${enrollment.programCode}`,
              baseProgramId: enrollment.programCode.replace(/_(?:LS|YD)$/u, ""),
              officialProgramCode: enrollment.programCode,
              code: enrollment.programCode,
              name: enrollment.programName,
              nameTr: enrollment.programNameTr ?? enrollment.programName,
              nameEn: enrollment.programNameEn,
              major: enrollment.programName,
              facultyId: enrollment.facultyId,
              faculty: enrollment.facultyName,
              planType: enrollment.planType,
            },
          };
        });
        setSharedTranscript(transcript);
        setAudits(nextAudits);
        setActiveEnrollmentId((current) =>
          nextAudits.some((audit) => audit.enrollment.id === current)
            ? current
            : (nextAudits.find((audit) => audit.enrollment.type === "main")
                ?.enrollment.id ??
              nextAudits[0]?.enrollment.id ??
              ""),
        );
        setLoading(false);
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) {
          setError(
            reason instanceof Error
              ? reason.message
              : "Your academic programs could not be loaded.",
          );
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, [configuredEnrollments, view]);

  const activeAudit =
    audits.find((audit) => audit.enrollment.id === activeEnrollmentId) ??
    audits[0];
  return { audits, setAudits, activeAudit, setActiveEnrollmentId, sharedTranscript, setSharedTranscript, loading, error };
}
