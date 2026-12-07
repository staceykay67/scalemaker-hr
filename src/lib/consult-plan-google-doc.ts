import { consultPlanDocBlocks, consultPlanDocTitle } from "@/lib/consult-plan-doc-format";
import type { IntakeAnswers } from "@/lib/consult-intake";
import type { UnreadableWebsite } from "@/lib/consult-unreadable-website";
import type { ConsultRecord } from "@/lib/consult-store";
import { getConsultStore } from "@/lib/consult-store";
import {
  GoogleDriveScopeError,
  createConsultPlanGoogleDoc,
  googleDriveMockEnabled,
  updateConsultPlanGoogleDoc,
} from "@/lib/google-drive-client";
import { hasGoogleOAuthClient } from "@/lib/google-calendar-client";

export async function syncConsultPlanGoogleDoc(input: {
  record: ConsultRecord;
  answers: IntakeAnswers;
  draft: string;
  areaNames: string[];
  unreadableWebsite?: UnreadableWebsite | null;
  fetchImpl?: typeof fetch;
}): Promise<{ docId: string; url: string } | null> {
  const draft = input.draft.trim();
  if (!draft) return null;
  if (!googleDriveMockEnabled() && !hasGoogleOAuthClient()) {
    console.warn("Consult plan Google Doc skipped. Google OAuth is not configured.");
    return null;
  }

  const blocks = consultPlanDocBlocks({
    record: input.record,
    answers: input.answers,
    draft,
    areaNames: input.areaNames,
    unreadableWebsite: input.unreadableWebsite ?? null,
  });
  const title = consultPlanDocTitle(input.record, input.answers);

  try {
    const store = getConsultStore();
    let docId = input.record.planGoogleDocId?.trim() ?? "";
    let result: { docId: string; url: string };
    if (docId) {
      result = await updateConsultPlanGoogleDoc({
        docId,
        blocks,
        fetchImpl: input.fetchImpl,
      });
    } else {
      result = await createConsultPlanGoogleDoc({
        title,
        blocks,
        fetchImpl: input.fetchImpl,
      });
      docId = result.docId;
      const saved = await store.savePlanGoogleDocId(input.record.assessmentId, docId);
      if (!saved) {
        console.warn("Consult plan Google Doc created but the doc id was not saved.");
      }
    }
    return result;
  } catch (error) {
    if (error instanceof GoogleDriveScopeError) {
      console.warn("Consult plan Google Doc skipped. Reconnect Google with Drive access.");
      return null;
    }
    const detail = error instanceof Error ? error.message : "unknown error";
    console.warn(`Consult plan Google Doc skipped. ${detail}`);
    return null;
  }
}