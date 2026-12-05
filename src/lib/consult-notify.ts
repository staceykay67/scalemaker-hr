import { intakeSummary, type IntakeAnswers } from "@/lib/consult-intake";
import { getFormspreeEndpoint, submitToFormspree } from "@/lib/formspree";
import { readResultsRecord } from "@/lib/results-record";
import { scoreAssessment } from "@/lib/scoring";
import { systemsConsultText, systemsContextFromLead } from "@/lib/systems-score";

export function consultIntakeSubject(assessmentId: string): string {
  return `Plan B Business Profile ${assessmentId}`;
}

export function consultIntakeMessage(input: {
  assessmentId: string;
  email: string;
  stripeSessionId: string | null;
  answers: IntakeAnswers;
  scoresText?: string;
  systemsText?: string;
  draftNote?: string;
  subjectOverride?: string;
}): { subject: string; text: string } {
  const text = [
    "Plan B Business Profile",
    `Assessment ID: ${input.assessmentId}`,
    `Customer email: ${input.email}`,
    `Stripe session: ${input.stripeSessionId ?? "(not recorded)"}`,
    "",
    "Category scores:",
    input.scoresText?.trim() || "Scores were not available.",
    "",
    "HR tools map:",
    input.systemsText?.trim() || "No HR tools map was submitted.",
    "",
    intakeSummary(input.answers),
    "",
    input.draftNote?.trim() || "The plan draft was not generated.",
  ].join("\n");
  return {
    subject: input.subjectOverride?.trim() || consultIntakeSubject(input.assessmentId),
    text,
  };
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

/** Assessment form first, then the contact form. Both already email Stacey. */
export function consultNotifyEndpoint(): string | null {
  return getFormspreeEndpoint("assessment") ?? getFormspreeEndpoint("contact");
}

export async function deliverConsultIntakeEmail(input: {
  assessmentId: string;
  email: string;
  stripeSessionId: string | null;
  answers: IntakeAnswers;
  scoresText?: string;
  systemsText?: string;
  draftNote?: string;
  subject?: string;
}): Promise<{ ok: boolean; status: number; error?: string; skipped?: "not-configured" }> {
  const endpoint = consultNotifyEndpoint();
  if (!endpoint) {
    console.warn("Business Profile notification skipped: Formspree is not configured.");
    return { ok: false, status: 0, skipped: "not-configured" };
  }

  const message = consultIntakeMessage({ ...input, subjectOverride: input.subject });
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
