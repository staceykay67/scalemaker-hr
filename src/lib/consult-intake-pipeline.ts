import { isConsultantHostedAssessment } from "@/lib/consultant-host-metadata";
import {
  deliverConsultIntakeEmail,
  prioritiesTextForConsult,
  scoresTextForConsult,
  systemsTextForConsult,
} from "@/lib/consult-notify";
import type { IntakeAnswers } from "@/lib/consult-intake";
import type { ConsultRecord } from "@/lib/consult-store";
import { getConsultStore } from "@/lib/consult-store";
import type { UnreadableWebsite } from "@/lib/consult-unreadable-website";
import { logPlanDraft, preparePlanDraft } from "@/lib/plan-draft";
import { syncConsultPlanGoogleDoc } from "@/lib/consult-plan-google-doc";
import { patchConsultCalendarEventPlanDocLink } from "@/lib/google-calendar-client";
import { type PlanDraftEmailStage, planDraftCompanyName, sendPlanDraftToStacey } from "@/lib/plan-mail";
import { decodeCompanyAreasParam } from "@/lib/multi-company-plan";
import { multiCompanyPlanDraftBrief } from "@/lib/multi-company-plan-draft";
import { multiCompanyEnabled } from "@/lib/multi-company-flag";
import type { CategoryId } from "@/lib/assessment-data";
import { quotePlanAreas } from "@/lib/plan-pricing";
import { readResultsRecord } from "@/lib/results-record";

const SAVED_BUT_NOT_SENT =
  "We saved your answers, but the notification did not send. Please submit again in a moment.";

export type ConsultPlanDraftBundle = {
  draft: string | null;
  note: string;
  unreadableWebsite?: UnreadableWebsite | null;
};

export async function generateConsultPlanDraft(input: {
  record: ConsultRecord;
  answers: IntakeAnswers;
  likertSource?: unknown;
  draftNotePrefix?: string;
}): Promise<ConsultPlanDraftBundle> {
  let scoresText = "";
  let systemsText = "No HR tools map was submitted.";
  try {
    scoresText = await scoresTextForConsult(input.record.assessmentId, input.likertSource ?? {});
    systemsText = await systemsTextForConsult(input.record.assessmentId);
  } catch {
    scoresText = "";
  }
  return buildDraft(
    input.record.selectedAreas,
    input.answers,
    scoresText,
    systemsText,
    input.draftNotePrefix,
    input.record.assessmentId,
    {
      groupId: input.record.groupId,
      companyAreasEncoded: input.record.companyAreasEncoded,
    }
  );
}

export async function runIntakeNotifyAndDraft(input: {
  record: ConsultRecord;
  answers: IntakeAnswers;
  likertSource?: unknown;
  emailSubject?: string;
  draftNotePrefix?: string;
  draftBundle?: ConsultPlanDraftBundle;
  planDocUrl?: string | null;
  skipPlanDocSync?: boolean;
  planDraftStage?: PlanDraftEmailStage;
}): Promise<{ notified: boolean; notifyError?: string; planDocUrl?: string | null }> {
  const { record, answers, likertSource } = input;
  let scoresText = "";
  let systemsText = "No HR tools map was submitted.";
  let prioritiesText = "";
  try {
    scoresText = await scoresTextForConsult(record.assessmentId, likertSource ?? {});
    systemsText = await systemsTextForConsult(record.assessmentId);
    prioritiesText = await prioritiesTextForConsult(record.assessmentId);
  } catch {
    scoresText = "";
  }

  const draft =
    input.draftBundle ??
    (await buildDraft(record.selectedAreas, answers, scoresText, systemsText, input.draftNotePrefix, record.assessmentId, {
      groupId: record.groupId,
      companyAreasEncoded: record.companyAreasEncoded,
    }));
  if (record.bookedAt) {
    try {
      if (answers.noWebsite) {
        await getConsultStore().saveWebsiteUnreadable(record.assessmentId, null);
      } else if (draft.unreadableWebsite) {
        await getConsultStore().saveWebsiteUnreadable(record.assessmentId, draft.unreadableWebsite);
      }
    } catch {
      // Intake notify should continue if persistence fails.
    }
  }
  const quoted = quotePlanAreas(record.selectedAreas);
  const areaNames = quoted.ok ? quoted.quote.areaNames : [];

  let planDocUrl = input.planDocUrl ?? null;
  if (!input.skipPlanDocSync && draft.draft) {
    const synced = await syncConsultPlanGoogleDoc({
      record,
      answers,
      draft: draft.draft,
      areaNames,
      unreadableWebsite: draft.unreadableWebsite ?? null,
    });
    planDocUrl = synced?.url ?? planDocUrl;
  }

  const stage = input.planDraftStage ?? "booking";
  if (stage === "complete" && planDocUrl && record.prepEventId) {
    try {
      await patchConsultCalendarEventPlanDocLink({
        eventId: record.prepEventId,
        docUrl: planDocUrl,
      });
    } catch {
      console.warn("Prep calendar event was not updated with the plan draft link.");
    }
  }

  if (draft.draft && stage === "complete") {
    try {
      const mailed = await sendPlanDraftToStacey({
        assessmentId: record.assessmentId,
        customerEmail: record.email,
        draft: draft.draft,
        planDocUrl,
        stage,
        companyName: planDraftCompanyName(answers, record.customerName),
        unreadableWebsite: draft.unreadableWebsite ?? null,
        answers,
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
      selectedAreas: record.selectedAreas,
      amountPaidCents: record.amountCents,
      answers,
      scoresText,
      systemsText,
      prioritiesText,
      draftNote: draft.note,
      subject: input.emailSubject,
      hostedSession: isConsultantHostedAssessment(record.assessmentId),
    });
    if (sent.skipped === "not-configured") {
      return { notified: false, planDocUrl };
    }
    if (!sent.ok) {
      return { notified: false, notifyError: SAVED_BUT_NOT_SENT, planDocUrl };
    }
  } catch (error) {
    console.warn("Business Profile notification failed.");
    console.warn(error instanceof Error ? error.name : "Error");
    return { notified: false, notifyError: SAVED_BUT_NOT_SENT, planDocUrl };
  }

  return { notified: true, planDocUrl };
}

async function buildDraft(
  areas: string[],
  answers: IntakeAnswers,
  scoresText: string,
  systemsText: string,
  notePrefix?: string,
  assessmentId?: string,
  consultMeta?: { groupId?: string | null; companyAreasEncoded?: string | null }
): Promise<ConsultPlanDraftBundle> {
  try {
    const quoted = quotePlanAreas(areas);
    let multiCompanyBrief: string | undefined;
    if (multiCompanyEnabled() && assessmentId) {
      const stored = await readResultsRecord(assessmentId).catch(() => null);
      const multi = stored?.multiCompany;
      if (multi && multi.groupId && (consultMeta?.groupId ? consultMeta.groupId === multi.groupId : true)) {
        const companyAreas = decodeCompanyAreasParam(consultMeta?.companyAreasEncoded ?? "");
        multiCompanyBrief = multiCompanyPlanDraftBrief({
          answers,
          multiCompany: multi,
          sharedAreas: (quoted.ok ? quoted.quote.areas : areas) as CategoryId[],
          companyAreas,
        });
      }
    }
    const result = await preparePlanDraft({
      answers,
      areaNames: quoted.ok ? quoted.quote.areaNames : [],
      scoresText,
      systemsText,
      multiCompanyBrief,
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
    return { draft: null, note, unreadableWebsite: null };
  }
}