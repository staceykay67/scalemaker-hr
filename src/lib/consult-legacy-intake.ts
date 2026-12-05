import { consultBookingPath } from "@/lib/paid-booking";
import { followUpPathForToken } from "@/lib/consult-resume";
import { isAssessmentId } from "@/lib/consult-intake";
import { getConsultStore } from "@/lib/consult-store";

/**
 * When someone opens the legacy full-intake URL after book-first shipped,
 * send them to booking or follow-up instead of the 15-question form.
 */
export async function legacyIntakeRedirectPath(assessmentId: string): Promise<string | null> {
  if (!isAssessmentId(assessmentId)) return null;
  const record = await getConsultStore().getByAssessmentId(assessmentId);
  if (!record?.paidAt) return null;

  if (!record.bookedAt) {
    return (
      consultBookingPath({
        sessionId: record.stripeSessionId,
        assessmentId: record.assessmentId,
      }) ?? null
    );
  }

  if (record.intakeResumeToken) {
    return followUpPathForToken(record.intakeResumeToken);
  }

  return (
    consultBookingPath({
      sessionId: record.stripeSessionId,
      assessmentId: record.assessmentId,
    }) ?? null
  );
}