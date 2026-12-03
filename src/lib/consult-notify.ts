import { intakeSummary, type IntakeAnswers } from "@/lib/consult-intake";
import { RESULTS_FROM } from "@/lib/results-email";
import { sendResendEmail } from "@/lib/resend";
import { CONTACT_EMAIL } from "@/lib/site-contact";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function consultIntakeSubject(assessmentId: string): string {
  return `Plan B consult intake ${assessmentId}`;
}

export function consultIntakeMessage(input: {
  assessmentId: string;
  email: string;
  stripeSessionId: string | null;
  answers: IntakeAnswers;
}): { subject: string; text: string; html: string } {
  const text = [
    "Plan B consult intake",
    `Assessment ID: ${input.assessmentId}`,
    `Customer email: ${input.email}`,
    `Stripe session: ${input.stripeSessionId ?? "(not recorded)"}`,
    "",
    intakeSummary(input.answers),
  ].join("\n");
  const html = `<pre style="font-family:Georgia,serif;white-space:pre-wrap;">${escapeHtml(text)}</pre>`;
  return { subject: consultIntakeSubject(input.assessmentId), text, html };
}

export async function deliverConsultIntakeEmail(
  input: {
    assessmentId: string;
    email: string;
    stripeSessionId: string | null;
    answers: IntakeAnswers;
  },
  fetchImpl: typeof fetch = fetch
): Promise<{ ok: boolean; status: number; error?: string; skipped?: "missing-key" }> {
  const message = consultIntakeMessage(input);
  const result = await sendResendEmail(
    {
      from: RESULTS_FROM,
      to: [CONTACT_EMAIL],
      replyTo: input.email,
      subject: message.subject,
      html: message.html,
      text: message.text,
    },
    fetchImpl
  );
  if (result.skipped) {
    console.info("Consult intake notification skipped: RESEND_API_KEY is not set.");
  } else if (!result.ok) {
    console.info(`Consult intake notification failed with status ${result.status}.`);
  }
  return result;
}
