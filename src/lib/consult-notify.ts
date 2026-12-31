import { intakeSummary, type IntakeAnswers } from "@/lib/consult-intake";
import { consultPaymentInternalSummary } from "@/lib/plan-pricing";
import { formatWhatMatters } from "@/lib/form-payloads";
import { planDraftCompanyName } from "@/lib/plan-mail";
import { readResultsRecord } from "@/lib/results-record";
import { RESULTS_FROM, RESULTS_REPLY_TO } from "@/lib/results-email";
import { sendResendEmail } from "@/lib/resend";
import { scoreAssessment } from "@/lib/scoring";
import { CONTACT_EMAIL } from "@/lib/site-contact";
import { systemsConsultText, systemsContextFromLead } from "@/lib/systems-score";

export function businessProfileEmailSubject(
  assessmentId: string,
  companyName: string,
  updated = false
): string {
  const company = companyName.trim() || "Business";
  const suffix = updated ? " (updated)" : "";
  return `[${assessmentId}] Business profile${suffix}: ${company}`;
}

/** @deprecated Use businessProfileEmailSubject instead. */
export function consultIntakeSubject(assessmentId: string): string {
  return businessProfileEmailSubject(assessmentId, "Business");
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function consultIntakeMessage(input: {
  assessmentId: string;
  email: string;
  stripeSessionId: string | null;
  selectedAreas?: string[];
  amountPaidCents?: number | null;
  answers: IntakeAnswers;
  scoresText?: string;
  systemsText?: string;
  prioritiesText?: string;
  draftNote?: string;
  subjectOverride?: string;
  hostedSession?: boolean;
}): { subject: string; text: string; html: string } {
  const companyName = planDraftCompanyName(input.answers, "");
  const paymentLine =
    input.selectedAreas?.length ?
      consultPaymentInternalSummary({
        selectedAreas: input.selectedAreas,
        amountPaidCents: input.amountPaidCents ?? null,
      })
    : null;
  const hostedLine = input.hostedSession ? "Lead source: consultant_hosted (consultant-led session)" : null;
  const text = [
    "Plan B Business Profile",
    hostedLine,
    `Assessment ID: ${input.assessmentId}`,
    `Customer email: ${input.email}`,
    `Stripe session: ${input.stripeSessionId ?? "(not recorded)"}`,
    ...(paymentLine ? [paymentLine] : []),
    "",
    "Category scores:",
    input.scoresText?.trim() || "Scores were not available.",
    "",
    "What matters most:",
    input.prioritiesText?.trim() || "No priorities were saved with the results.",
    "",
    "HR tools map:",
    input.systemsText?.trim() || "No HR tools map was submitted.",
    "",
    intakeSummary(input.answers),
    "",
    input.draftNote?.trim() || "The plan draft was not generated.",
  ].join("\n");
  const subject =
    input.subjectOverride?.trim() ||
    businessProfileEmailSubject(input.assessmentId, companyName);
  const html = `<div style="font-family:Georgia,serif;line-height:1.6;color:#1a1a1a;max-width:640px;">
<p style="font-weight:700;color:#0b422c;margin:0 0 12px;">Plan B Business Profile</p>
<pre style="white-space:pre-wrap;font-family:Georgia,serif;font-size:14px;margin:0;">${escapeHtml(text)}</pre>
</div>`;
  return { subject, text, html };
}

function answeredLikert(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const likert: Record<string, string> = {};
  for (const [key, answer] of Object.entries(value)) {
    if (typeof answer === "string" && answer.trim()) likert[key] = answer;
  }
  return likert;
}

/** Same text the plan draft uses: the stored results record, otherwise the request likert. */
export async function scoresTextForConsult(
  assessmentId: string,
  source: { likert?: unknown; risks?: unknown }
): Promise<string> {
  const stored = await readResultsRecord(assessmentId);
  const likert = stored?.likert ?? answeredLikert(source.likert);
  const risks = stored?.risks ?? (Array.isArray(source.risks) ? source.risks.map(String) : []);
  if (Object.keys(likert).length === 0) return "";
  const scores = scoreAssessment(likert, risks);
  return scores.categories
    .map((area) => `${area.name}: ${area.displayPercent === null ? "not scored" : `${area.displayPercent}%`}`)
    .join("\n");
}

export async function systemsTextForConsult(assessmentId: string): Promise<string> {
  const stored = await readResultsRecord(assessmentId);
  if (!stored?.systems) return "No HR tools map was submitted.";
  return systemsConsultText(
    stored.systems,
    systemsContextFromLead({ likert: stored.likert, risks: stored.risks })
  );
}

export async function prioritiesTextForConsult(assessmentId: string): Promise<string> {
  const stored = await readResultsRecord(assessmentId);
  const priorities = stored?.priorities;
  if (!priorities) return "";
  const lines: string[] = [];
  const outcomes = formatWhatMatters(priorities.outcomes, priorities.outcomeOther);
  if (outcomes) lines.push(`Outcomes: ${outcomes}`);
  if (priorities.timeline.trim()) lines.push(`Timeline: ${priorities.timeline.trim()}`);
  if (priorities.interest?.trim()) lines.push(`Exploring: ${priorities.interest.trim()}`);
  return lines.join("\n");
}

export async function deliverConsultIntakeEmail(input: {
  assessmentId: string;
  email: string;
  stripeSessionId: string | null;
  selectedAreas?: string[];
  amountPaidCents?: number | null;
  answers: IntakeAnswers;
  scoresText?: string;
  systemsText?: string;
  prioritiesText?: string;
  draftNote?: string;
  subject?: string;
  hostedSession?: boolean;
}): Promise<{ ok: boolean; status: number; error?: string; skipped?: "not-configured" }> {
  const prioritiesText =
    input.prioritiesText ?? (await prioritiesTextForConsult(input.assessmentId));
  const message = consultIntakeMessage({
    ...input,
    prioritiesText,
    subjectOverride: input.subject,
    hostedSession: input.hostedSession,
  });

  const result = await sendResendEmail({
    from: RESULTS_FROM,
    to: [CONTACT_EMAIL],
    replyTo: input.email.trim() || RESULTS_REPLY_TO,
    subject: message.subject,
    html: message.html,
    text: message.text,
  });

  if (result.skipped === "missing-key") {
    console.warn("Business Profile notification skipped: Resend is not configured.");
    return { ok: false, status: 0, skipped: "not-configured" };
  }
  if (!result.ok) {
    console.warn(`Business Profile notification failed with status ${result.status}.`);
    if (result.error) console.warn(result.error);
    return { ok: false, status: result.status, error: result.error };
  }
  return { ok: true, status: result.status };
}