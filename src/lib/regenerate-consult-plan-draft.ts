import { generateConsultPlanDraft } from "@/lib/consult-intake-pipeline";
import type { IntakeAnswers } from "@/lib/consult-intake";
import { syncConsultPlanGoogleDoc } from "@/lib/consult-plan-google-doc";
import type { ConsultRecord } from "@/lib/consult-store";
import { getConsultStore } from "@/lib/consult-store";
import { patchConsultCalendarEventPlanDocLink } from "@/lib/google-calendar-client";
import { planDraftCompanyName, sendPlanDraftToStacey } from "@/lib/plan-mail";
import { quotePlanAreas } from "@/lib/plan-pricing";

export type RegeneratePlanDraftStep = "generate" | "sync" | "calendar" | "email";

export type RegeneratePlanDraftSuccess = {
  ok: true;
  docUrl: string;
  calendarPatched: boolean;
  emailSent: boolean;
};

export type RegeneratePlanDraftFailure = {
  ok: false;
  step: RegeneratePlanDraftStep;
  error: string;
};

export type RegeneratePlanDraftResult = RegeneratePlanDraftSuccess | RegeneratePlanDraftFailure;

export type RegenerateConsultPlanDraftDeps = {
  getRecord?: (assessmentId: string) => Promise<ConsultRecord | null>;
  generateDraft?: typeof generateConsultPlanDraft;
  syncDoc?: typeof syncConsultPlanGoogleDoc;
  patchCalendar?: typeof patchConsultCalendarEventPlanDocLink;
  sendDraft?: typeof sendPlanDraftToStacey;
};

export function consultEligibleForPlanDraftRegeneration(record: ConsultRecord): boolean {
  return Boolean(
    record.bookedAt &&
      record.intakeCompleteAt &&
      record.intake &&
      !record.planGoogleDocId?.trim()
  );
}

export async function regenerateConsultPlanDraft(
  assessmentId: string,
  deps: RegenerateConsultPlanDraftDeps = {}
): Promise<RegeneratePlanDraftResult> {
  const getRecord = deps.getRecord ?? ((id) => getConsultStore().getByAssessmentId(id));
  const generateDraft = deps.generateDraft ?? generateConsultPlanDraft;
  const syncDoc = deps.syncDoc ?? syncConsultPlanGoogleDoc;
  const patchCalendar = deps.patchCalendar ?? patchConsultCalendarEventPlanDocLink;
  const sendDraft = deps.sendDraft ?? sendPlanDraftToStacey;

  const record = await getRecord(assessmentId);
  if (!record) {
    return { ok: false, step: "generate", error: "Consult not found." };
  }
  if (!consultEligibleForPlanDraftRegeneration(record)) {
    return {
      ok: false,
      step: "generate",
      error: "Consult is not eligible for plan draft regeneration.",
    };
  }

  const answers = record.intake as IntakeAnswers;
  const draftBundle = await generateDraft({
    record,
    answers,
    likertSource: {},
  });
  const unreadableWebsite = draftBundle.unreadableWebsite ?? null;
  if (!draftBundle.draft?.trim()) {
    return { ok: false, step: "generate", error: "Plan draft was not generated." };
  }

  const quoted = quotePlanAreas(record.selectedAreas);
  const areaNames = quoted.ok ? quoted.quote.areaNames : [];
  const synced = await syncDoc({
    record,
    answers,
    draft: draftBundle.draft,
    areaNames,
    unreadableWebsite: answers.noWebsite ? null : unreadableWebsite,
  });
  if (!synced?.url) {
    return { ok: false, step: "sync", error: "Plan Google Doc was not created." };
  }

  const refreshed = (await getRecord(assessmentId)) ?? record;
  if (!refreshed.planGoogleDocId?.trim()) {
    return { ok: false, step: "sync", error: "Plan Google Doc id was not saved." };
  }

  const eventId = refreshed.bookingEventId?.trim() ?? "";
  if (!eventId) {
    return { ok: false, step: "calendar", error: "Booking calendar event is missing." };
  }

  try {
    await patchCalendar({ eventId, docUrl: synced.url });
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Calendar update failed.";
    return { ok: false, step: "calendar", error: detail };
  }

  let emailSent = false;
  try {
    const mailed = await sendDraft({
      assessmentId: refreshed.assessmentId,
      customerEmail: refreshed.email,
      draft: draftBundle.draft,
      planDocUrl: synced.url,
      stage: "complete",
      companyName: planDraftCompanyName(answers, refreshed.customerName),
      unreadableWebsite: answers.noWebsite ? null : unreadableWebsite,
      answers,
    });
    emailSent = mailed.ok;
    if (!mailed.ok) {
      return { ok: false, step: "email", error: "Plan draft email did not send." };
    }
  } catch {
    return { ok: false, step: "email", error: "Plan draft email did not send." };
  }

  return {
    ok: true,
    docUrl: synced.url,
    calendarPatched: true,
    emailSent,
  };
}