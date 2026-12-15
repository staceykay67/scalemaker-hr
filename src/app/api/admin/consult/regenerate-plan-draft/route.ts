import { NextRequest, NextResponse } from "next/server";
import { isAssessmentId } from "@/lib/consult-intake";
import { authorizedGoogleCalendarAdmin, googleCalendarAdminSecret } from "@/lib/google-calendar-admin-auth";
import { getConsultStore } from "@/lib/consult-store";
import {
  consultEligibleForPlanDraftRegeneration,
  regenerateConsultPlanDraft,
  type RegeneratePlanDraftFailure,
} from "@/lib/regenerate-consult-plan-draft";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function failureStatus(result: RegeneratePlanDraftFailure): number {
  if (result.step === "generate" && result.error === "Consult is not eligible for plan draft regeneration.") {
    return 409;
  }
  if (result.step === "generate" && result.error === "Consult not found.") {
    return 404;
  }
  return 502;
}

export async function POST(request: NextRequest) {
  if (!googleCalendarAdminSecret()) {
    console.warn("Plan draft regeneration refused: GOOGLE_CALENDAR_ADMIN_SECRET is not set.");
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }
  if (!authorizedGoogleCalendarAdmin(request)) {
    console.warn("Plan draft regeneration refused: invalid or missing admin credentials.");
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Request body is missing." }, { status: 400 });
  }
  const source = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const assessmentId = typeof source.assessmentId === "string" ? source.assessmentId.trim() : "";
  if (!isAssessmentId(assessmentId)) {
    return NextResponse.json({ ok: false, error: "A valid assessmentId is required." }, { status: 400 });
  }

  const record = await getConsultStore().getByAssessmentId(assessmentId);
  if (!record) {
    return NextResponse.json({ ok: false, error: "Consult not found." }, { status: 404 });
  }
  if (record.planGoogleDocId?.trim()) {
    return NextResponse.json(
      { ok: false, error: "Plan Google Doc already exists for this consult." },
      { status: 409 }
    );
  }
  if (!consultEligibleForPlanDraftRegeneration(record)) {
    return NextResponse.json(
      { ok: false, error: "Consult must be booked with intake complete and no plan doc yet." },
      { status: 409 }
    );
  }

  const result = await regenerateConsultPlanDraft(assessmentId);
  if (!result.ok) {
    return NextResponse.json(result, { status: failureStatus(result) });
  }
  return NextResponse.json(result);
}