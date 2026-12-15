import { isAssessmentId } from "@/lib/consult-intake";
import type { ConsultRecord } from "@/lib/consult-store";
import { getConsultStore } from "@/lib/consult-store";
import { quotePlanAreas, type PlanQuote } from "@/lib/plan-pricing";

export async function loadPaidConsultForBooking(input: {
  sessionId?: string;
  assessmentId?: string;
}): Promise<{ record: ConsultRecord; quote: PlanQuote } | { error: string; status: number }> {
  const sessionId = input.sessionId?.trim() ?? "";
  const assessmentId = input.assessmentId?.trim() ?? "";
  if (!sessionId && !isAssessmentId(assessmentId)) {
    return { error: "This booking link is not valid.", status: 400 };
  }
  const store = getConsultStore();
  const record = sessionId
    ? await store.getBySessionId(sessionId)
    : await store.getByAssessmentId(assessmentId);
  if (!record?.paidAt) {
    return { error: "Complete payment before booking your walkthrough.", status: 403 };
  }
  const quoted = quotePlanAreas(record.selectedAreas);
  if (!quoted.ok) {
    return { error: "We could not determine your call length.", status: 422 };
  }
  return { record, quote: quoted.quote };
}