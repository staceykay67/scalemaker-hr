import { intakeSummary, type IntakeAnswers } from "@/lib/consult-intake";
import { getFormspreeEndpoint, submitToFormspree } from "@/lib/formspree";

export function consultIntakeSubject(assessmentId: string): string {
  return `Plan B Business Profile ${assessmentId}`;
}

export function consultIntakeMessage(input: {
  assessmentId: string;
  email: string;
  stripeSessionId: string | null;
  answers: IntakeAnswers;
  draftNote?: string;
}): { subject: string; text: string } {
  const text = [
    "Plan B Business Profile",
    `Assessment ID: ${input.assessmentId}`,
    `Customer email: ${input.email}`,
    `Stripe session: ${input.stripeSessionId ?? "(not recorded)"}`,
    "",
    intakeSummary(input.answers),
    "",
    input.draftNote?.trim() || "The plan draft was not generated.",
  ].join("\n");
  return { subject: consultIntakeSubject(input.assessmentId), text };
}

/** Assessment form first, then the contact form. Both already email Stacey. */
export function consultNotifyEndpoint(): string | null {
  return getFormspreeEndpoint("assessment") ?? getFormspreeEndpoint("contact");
}

export async function deliverConsultIntakeEmail(input: {
  assessmentId: string;
  email: string;
  stripeSessionId: string | null;
  answers: IntakeAnswers;
  draftNote?: string;
}): Promise<{ ok: boolean; status: number; error?: string; skipped?: "not-configured" }> {
  const endpoint = consultNotifyEndpoint();
  if (!endpoint) {
    console.warn("Business Profile notification skipped: Formspree is not configured.");
    return { ok: false, status: 0, skipped: "not-configured" };
  }

  const message = consultIntakeMessage(input);
  const result = await submitToFormspree(endpoint, {
    formType: "business-profile",
    _subject: message.subject,
    email: input.email,
    _replyto: input.email,
    assessmentId: input.assessmentId,
    message: message.text,
  });
  if (!result.ok) {
    console.warn(`Business Profile notification failed with status ${result.status}.`);
  }
  return result;
}
