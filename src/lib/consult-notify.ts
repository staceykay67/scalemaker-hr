import { intakeSummary, type IntakeAnswers } from "@/lib/consult-intake";
import { getFormspreeEndpoint, submitToFormspree } from "@/lib/formspree";

export function consultIntakeSubject(assessmentId: string): string {
  return `Plan B consult intake ${assessmentId}`;
}

export function consultIntakeMessage(input: {
  assessmentId: string;
  email: string;
  stripeSessionId: string | null;
  answers: IntakeAnswers;
}): { subject: string; text: string } {
  const text = [
    "Plan B consult intake",
    `Assessment ID: ${input.assessmentId}`,
    `Customer email: ${input.email}`,
    `Stripe session: ${input.stripeSessionId ?? "(not recorded)"}`,
    "",
    intakeSummary(input.answers),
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
}): Promise<{ ok: boolean; status: number; error?: string; skipped?: "not-configured" }> {
  const endpoint = consultNotifyEndpoint();
  if (!endpoint) {
    console.warn("Consult intake notification skipped: Formspree is not configured.");
    return { ok: false, status: 0, skipped: "not-configured" };
  }

  const message = consultIntakeMessage(input);
  const result = await submitToFormspree(endpoint, {
    formType: "consult-intake",
    _subject: message.subject,
    email: input.email,
    _replyto: input.email,
    assessmentId: input.assessmentId,
    message: message.text,
  });
  if (!result.ok) {
    console.warn(`Consult intake notification failed with status ${result.status}.`);
  }
  return result;
}
