import type { ConsultStore } from "@/lib/consult-store";

export type SessionExpirer = (sessionId: string) => Promise<unknown>;

export async function expireOpenCheckoutForAssessment(input: {
  store: ConsultStore;
  assessmentId: string;
  expireSession: SessionExpirer;
}): Promise<string | null> {
  const existing = await input.store.getByAssessmentId(input.assessmentId);
  if (!existing?.stripeSessionId || existing.paidAt) return null;
  const sessionId = existing.stripeSessionId;
  try {
    await input.expireSession(sessionId);
  } catch {
    console.info("Could not expire previous checkout session; continuing with a new session.");
  }
  return sessionId;
}