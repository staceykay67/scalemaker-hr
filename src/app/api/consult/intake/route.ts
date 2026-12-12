import { NextRequest, NextResponse } from "next/server";
import { runIntakeNotifyAndDraft } from "@/lib/consult-intake-pipeline";
import {
  isRemainingIntakeComplete,
  mergeIntake,
  turnoverCompaniesFromResults,
  turnoverHeadcountContextFromResults,
  validateRemainingIntake,
} from "@/lib/consult-intake-phases";
import { isAssessmentId, validateIntake, type IntakeAnswers } from "@/lib/consult-intake";
import { businessProfileEmailSubject } from "@/lib/consult-notify";
import { planDraftCompanyName } from "@/lib/plan-mail";
import { readResultsRecord } from "@/lib/results-record";
import { getConsultStore } from "@/lib/consult-store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const SAVED_BUT_NOT_SENT =
  "We saved your answers, but the notification did not send. Please submit again in a moment.";

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Answers are missing." }, { status: 400 });
  }
  const source = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const phase = typeof source.phase === "string" ? source.phase.trim() : "full";
  const resumeToken = typeof source.resumeToken === "string" ? source.resumeToken.trim() : "";

  let assessmentId = typeof source.assessmentId === "string" ? source.assessmentId.trim() : "";
  const store = getConsultStore();

  if (resumeToken) {
    const byToken = await store.getByResumeToken(resumeToken);
    if (!byToken?.paidAt) {
      return NextResponse.json({ ok: false, error: "This link is not valid." }, { status: 404 });
    }
    assessmentId = byToken.assessmentId;
  }

  if (!isAssessmentId(assessmentId)) {
    return NextResponse.json(
      { ok: false, error: "Open this form from your booking confirmation or reminder email." },
      { status: 400 }
    );
  }

  const existing = await store.getByAssessmentId(assessmentId);
  if (!existing?.paidAt) {
    return NextResponse.json(
      { ok: false, error: "Complete payment before sending answers." },
      { status: 409 }
    );
  }

  const storedResults = await readResultsRecord(assessmentId).catch(() => null);
  const toolsOptional = Boolean(storedResults?.systems);
  const turnoverCompanies = turnoverCompaniesFromResults(storedResults?.multiCompany);
  const turnoverHeadcountContext = turnoverHeadcountContextFromResults(storedResults);
  const intakeOptions = { toolsOptional, turnoverCompanies, turnoverHeadcountContext };

  let validated:
    | { ok: true; value: IntakeAnswers }
    | { ok: false; error: string; fields: Partial<Record<keyof IntakeAnswers, string>> };

  if (phase === "remaining") {
    const base = mergeIntake(null, existing.intake ?? {});
    validated = validateRemainingIntake(source.intake, base, intakeOptions);
  } else {
    validated = validateIntake(source.intake, intakeOptions);
  }

  if (!validated.ok) {
    return NextResponse.json(
      { ok: false, error: validated.error, fields: validated.fields },
      { status: 400 }
    );
  }

  const markComplete =
    phase === "full" || isRemainingIntakeComplete(validated.value, intakeOptions);

  const saved = await store.saveIntake(assessmentId, validated.value, { markComplete });
  if (!saved) {
    return NextResponse.json(
      { ok: false, error: "Complete payment before sending answers." },
      { status: 409 }
    );
  }

  const isUpdate = Boolean(existing.intake && existing.bookedAt);
  const companyName = planDraftCompanyName(validated.value, saved.customerName);
  const notify = await runIntakeNotifyAndDraft({
    record: saved,
    answers: validated.value,
    likertSource: source,
    emailSubject: businessProfileEmailSubject(assessmentId, companyName, isUpdate),
    draftNotePrefix: isUpdate ? "Updated after booking." : undefined,
    planDraftStage: phase === "remaining" ? "complete" : "booking",
  });

  if (notify.notifyError) {
    return NextResponse.json({ ok: false, saved: true, error: SAVED_BUT_NOT_SENT }, { status: 502 });
  }

  return NextResponse.json({
    ok: true,
    notified: notify.notified,
    intakeComplete: markComplete,
  });
}