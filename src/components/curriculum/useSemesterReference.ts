"use client";

import { useEffect, useState } from "react";
import { responseJson } from "@/lib/http/responseJson";
import type { ItuCurriculum, ItuCurriculumPlan } from "@/lib/itu/curriculum/types";

export function defaultReferenceId(plans: ItuCurriculumPlan[]) {
  const current = plans.filter(plan => plan.isCurrent);
  if (current.length === 1) return current[0].id;
  return plans.length === 1 ? plans[0].id : undefined;
}

// The parent keys the view by enrollment and curriculum. A reference failure
// must leave the student's actual double-major requirements available.
export function useSemesterReference(programCode?: string) {
  const [plans, setPlans] = useState<ItuCurriculumPlan[]>();
  const [selected, setSelected] = useState<number>();
  const [curriculum, setCurriculum] = useState<ItuCurriculum | null>();
  const [listAttempt, setListAttempt] = useState(0);
  const [detailAttempt, setDetailAttempt] = useState(0);
  const query = programCode ? `programCode=${encodeURIComponent(programCode)}&planType=undergraduate` : "";

  useEffect(() => {
    if (!query) return;
    const controller = new AbortController();
    const { signal } = controller;
    void fetch(`/api/itu/curriculum/plans?${query}`, { signal })
      .then(response => responseJson<{ plans: ItuCurriculumPlan[] }>(response))
      .then(({ plans }) => {
        if (signal.aborted) return;
        setPlans(plans);
        setSelected(defaultReferenceId(plans));
      })
      .catch(() => { if (!signal.aborted) setPlans([]); });
    return () => controller.abort();
  }, [query, listAttempt]);

  useEffect(() => {
    if (!selected || !query) return;
    const controller = new AbortController();
    const { signal } = controller;
    void fetch(`/api/itu/curriculum/${selected}?${query}`, { signal })
      .then(response => responseJson<{ curriculum: ItuCurriculum }>(response))
      .then(({ curriculum }) => {
        if (!signal.aborted) setCurriculum(curriculum.planId === selected && curriculum.programCode === programCode &&
          curriculum.planType === "undergraduate" && curriculum.semesters.length ? curriculum : null);
      })
      .catch(() => { if (!signal.aborted) setCurriculum(null); });
    return () => controller.abort();
  }, [query, programCode, selected, detailAttempt]);

  function select(id: number) {
    setCurriculum(undefined);
    setSelected(id);
  }

  function retry() {
    if (selected) {
      setCurriculum(undefined);
      setDetailAttempt(value => value + 1);
    } else {
      setPlans(undefined);
      setListAttempt(value => value + 1);
    }
  }

  return {
    plans, selected, select, retry, curriculum: curriculum ?? undefined,
    loading: Boolean(query && (!plans || (selected && curriculum === undefined))),
    unavailable: plans?.length === 0 || curriculum === null,
  };
}
