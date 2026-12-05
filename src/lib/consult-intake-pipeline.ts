import { deliverConsultIntakeEmail, scoresTextForConsult, systemsTextForConsult } from "@/lib/consult-notify";
import type { IntakeAnswers } from "@/lib/consult-intake";
import type { ConsultRecord } from "@/lib/consult-store";
import { logPlanDraft, preparePlanDraft } from "@/lib/plan-draft";
import { sendPlanDraftToStacey } from "@/lib/plan-mail";
import { quotePlanAreas } from "@/lib/plan-pricing";

const SAVED_BUT_NOT_SENT =
  "We saved your answers, but the notification did not send. Please submit again in a moment.";

export async function runIntakeNotifyAndDraft(input: {
  record: ConsultRecord;
  answers: IntakeAnswers;
  likertSource?: unknown;
  emailSubject?: string;
  draftNotePrefix?: string;
}): Promise<{ notified: boolean; notifyError?: string }> {
  const { record, answers, likertSource } = input;
  let scoresText = "";
  let systemsText = "No HR tools map was submitted.";
  try {
    scoresText = await scoresTextForConsult(record.assessmentId, likertSource ?? {});
    systemsText = await systemsTextForConsult(record.assessmentId);
  } catch {
    scoresText = "";
  }

  const draft = await buildDraft(record.selectedAreas, answers, scoresText, systemsText, input.draftNotePrefix);
  if (draft.draft) {
    try {
      const mailed = await sendPlanDraftToStacey({
        assessmentId: record.assessmentId,
        customerEmail: record.email,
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
      assessmentId: record.assessmentId,
      email: record.email,
      stripeSessionId: record.stripeSessionId,
      answers,
      scoresText,
      systemsText,
      draftNote: draft.note,
      subject: input.emailSubject,
    });
    if (sent.skipped === "not-configured") {
      return { notified: false };
    }
    if (!sent.ok) {
      return { notified: false, notifyError: SAVED_BUT_NOT_SENT };
    }
  } catch (error) {
    console.warn("Business Profile notification failed.");
    console.warn(error instanceof Error ? error.name : "Error");
    return { notified: false, notifyError: SAVED_BUT_NOT_SENT };
  }

  return { notified: true };
}

async function buildDraft(
  areas: string[],
  answers: IntakeAnswers,
  scoresText: string,
  systemsText: string,
  notePrefix?: string
): Promise<{ draft: string | null; note: string }> {
  try {
    const quoted = quotePlanAreas(areas);
    const result = await preparePlanDraft({
      answers,
      areaNames: quoted.ok ? quoted.quote.areaNames : [],
      scoresText,
      systemsText,
    });
    if (notePrefix && result.note) {
      return { ...result, note: `${notePrefix} ${result.note}` };
    }
    return result;
  } catch {
    const note = notePrefix
      ? `${notePrefix} The plan draft was not generated.`
      : "The plan draft was not generated.";
    logPlanDraft("skipped", note);
    return { draft: null, note };
  }
  const note = notePrefix ? `${notePrefix} The plan draft was not generated.` : "The plan draft was not generated.";
  return { draft: null, note };
}