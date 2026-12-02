import type { AssessmentLeadInput } from "@/lib/form-payloads";

/** POST the same assessment body to HRis after Formspree. Failures are logged and ignored. */
export async function postAssessmentToHris(body: AssessmentLeadInput): Promise<void> {
  const url = process.env.HRIS_ASSESSMENT_INGEST_URL?.trim();
  const secret = process.env.HRIS_ASSESSMENT_INGEST_SECRET?.trim();
  if (!url || !secret) return;
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-assessment-ingest-secret": secret,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(12_000),
    });
    if (!response.ok) {
      console.warn("hris assessment ingest failed", response.status);
    }
  } catch (error) {
    console.warn("hris assessment ingest error", error);
  }
}