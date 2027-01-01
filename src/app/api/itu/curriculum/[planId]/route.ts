import { NextRequest, NextResponse } from "next/server";

import {
  curriculumPlanIdSchema,
  curriculumProgramCodeSchema,
} from "@/lib/itu/curriculum/schemas";
import { publicCache } from "@/lib/itu/services/publicCache";
import { getCurriculum } from "@/lib/itu/curriculum/services/getCurriculum";
import { getCurriculumPlans } from "@/lib/itu/curriculum/services/getCurriculumPlans";
import { ItuObsUpstreamError } from "@/lib/itu/errors";
import type { ItuPlanType } from "@/lib/itu/curriculum/types";

// Cache only complete, parsed public data. Eligibility is checked on every request.
const curriculum = publicCache<Awaited<ReturnType<typeof getCurriculum>>>(6 * 60 * 60, value => !value.warnings.length);

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ planId: string }> },
) {
  const { planId: rawPlanId } = await context.params;
  const planId = curriculumPlanIdSchema.safeParse(rawPlanId);
  const programCode = curriculumProgramCodeSchema.safeParse(
    request.nextUrl.searchParams.get("programCode"),
  );
  if (!planId.success || !programCode.success) {
    return NextResponse.json(
      { error: { code: "INVALID_CURRICULUM", message: "A valid plan and undergraduate program are required." } },
      { status: 400 },
    );
  }
  const planType = request.nextUrl.searchParams.get("planType") as ItuPlanType | null;
  const primary = curriculumProgramCodeSchema.optional().safeParse(request.nextUrl.searchParams.get("primaryProgramCode") ?? undefined);
  if (!primary.success) return NextResponse.json({ error: { code: "INVALID_PROGRAM_CODE" } }, { status: 400 });
  const primaryProgramCode = primary.data;
  if (!planType || !["undergraduate", "cap", "yandal"].includes(planType)) {
    return NextResponse.json({ error: { code: "INVALID_PLAN_TYPE", message: "A valid curriculum type is required." } }, { status: 400 });
  }
  try {
    const plans = await getCurriculumPlans(programCode.data, planType, primaryProgramCode);
    if (!plans.some((plan) => plan.id === planId.data)) {
      return NextResponse.json(
        { error: { code: "PLAN_NOT_FOUND", message: "This plan does not belong to the selected program." } },
        { status: 404 },
      );
    }
    return NextResponse.json({
      curriculum: await curriculum(JSON.stringify([planId.data, programCode.data, planType]),
        () => getCurriculum(planId.data, programCode.data, planType)),
    });
  } catch (error: unknown) {
    const upstream = error instanceof ItuObsUpstreamError;
    return NextResponse.json(
      {
        error: {
          code: upstream ? "OBS_UNAVAILABLE" : "INTERNAL_ERROR",
          message: upstream
            ? "The curriculum is temporarily unavailable from İTÜ OBS."
            : "The curriculum could not be loaded.",
        },
      },
      { status: upstream ? 502 : 500 },
    );
  }
}
