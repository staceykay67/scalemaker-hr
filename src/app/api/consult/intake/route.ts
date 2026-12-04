import { NextRequest, NextResponse } from "next/server";
import { deliverConsultIntakeEmail } from "@/lib/consult-notify";
import { isAssessmentId, validateIntake, type IntakeAnswers } from "@/lib/consult-intake";
import { logPlanDraft, preparePlanDraft } from "@/lib/plan-draft";
import { sendPlanDraftToStacey } from "@/lib/plan-mail";
import { quotePlanAreas } from "@/lib/plan-pricing";
import { readResultsRecord } from "@/lib/results-record";
import { scoreAssessment } from "@/lib/scoring";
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
    return NextResponse.json({ ok: false, error: "Business Profile answers are missing." }, { status: 400 });
  }
  const source = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const assessmentId = typeof source.assessmentId === "string" ? source.assessmentId.trim() : "";
  if (!isAssessmentId(assessmentId)) {
    return NextResponse.json(
      { ok: false, error: "Open the Business Profile from your payment confirmation." },
      { status: 400 }
    );
  }

  const validated = validateIntake(source.intake);
  if (!validated.ok) {
    return NextResponse.json(
      { ok: false, error: validated.error, fields: validated.fields },
      { status: 400 }
    );
  }

  const store = getConsultStore();
  const saved = await store.saveIntake(assessmentId, validated.value);
  if (!saved) {
    return NextResponse.json(
      { ok: false, error: "Complete payment before sending the Business Profile." },
      { status: 409 }
    );
  }

  const draft = await buildDraft(saved.assessmentId, saved.selectedAreas, validated.value, source);
  if (draft.draft) {
    try {
      const mailed = await sendPlanDraftToStacey({
        assessmentId,
        customerEmail: saved.email,
        draft: draft.draft,
      });
      if (mailed.ok) {
        draft.note = "A plan draft was emailed to Stacey only.";
        logPlanDraft("emailed");
      } else {
        draft.note = `${draft.note} The draft email did not send.`;
        logPlanDraft("skipped", "The draft email did not send.");
      }
    } catch {
      draft.note = "The plan draft was written, but the draft email did not send.";
      logPlanDraft("skipped", "The draft email did not send.");
    }
  }

  try {
    const sent = await deliverConsultIntakeEmail({
      assessmentId,
      email: saved.email,
      stripeSessionId: saved.stripeSessionId,
      answers: validated.value,
      draftNote: draft.note,
    });
    if (sent.skipped === "not-configured") {
      return NextResponse.json({ ok: true, notified: false });
    }
    if (!sent.ok) {
      return NextResponse.json({ ok: false, saved: true, error: SAVED_BUT_NOT_SENT }, { status: 502 });
    }
  } catch (error) {
    console.warn("Business Profile notification failed.");
    console.warn(error instanceof Error ? error.name : "Error");
    return NextResponse.json({ ok: false, saved: true, error: SAVED_BUT_NOT_SENT }, { status: 502 });
  }

  return NextResponse.json({ ok: true });
}

async function buildDraft(
  assessmentId: string,
  areas: string[],
  answers: IntakeAnswers,
  source: Record<string, unknown>
): Promise<{ draft: string | null; note: string }> {
  try {
    const stored = await readResultsRecord(assessmentId);
    const likert = stored?.likert ?? answeredLikert(source.likert);
    const risks = stored?.risks ?? (Array.isArray(source.risks) ? source.risks.map(String) : []);
    let scoresText = "";
    if (Object.keys(likert).length > 0) {
      const scores = scoreAssessment(likert, risks);
      scoresText = scores.categories
        .map((area) => `${area.name}: ${area.displayPercent === null ? "not scored" : `${area.displayPercent}%`}`)
        .join("\n");
    }
    const quoted = quotePlanAreas(areas);
    return await preparePlanDraft({
      answers,
      areaNames: quoted.ok ? quoted.quote.areaNames : [],
      scoresText,
    });
  } catch {
    const note = "The plan draft was not generated.";
    logPlanDraft("skipped", note);
    return { draft: null, note };
  }
}

function answeredLikert(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const likert: Record<string, string> = {};
  for (const [key, answer] of Object.entries(value)) {
    if (typeof answer === "string" && answer.trim()) likert[key] = answer;
  }
  return likert;
}
