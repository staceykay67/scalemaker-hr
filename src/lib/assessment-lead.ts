import { isAssessmentRateLimitedResponse } from "@/lib/assessment-rate-limit";
import type { SystemsAnswers } from "@/lib/systems-data";
import type { AssessmentRecord } from "@/lib/storage";

export type PriorityFields = Pick<
  AssessmentRecord,
  "outcomes" | "outcomeOther" | "timeline"
>;

export function prioritiesFingerprint(record: PriorityFields): string {
  return JSON.stringify({
    outcomes: [...record.outcomes]
      .map((item) => item.trim())
      .filter(Boolean)
      .sort(),
    outcomeOther: record.outcomeOther.trim(),
    timeline: record.timeline.trim(),
  });
}

export function hasPriorities(record: PriorityFields): boolean {
  return (
    record.outcomes.some((item) => item.trim()) ||
    record.outcomeOther.trim().length > 0 ||
    record.timeline.trim().length > 0
  );
}

export function assessmentLeadBody(record: AssessmentRecord) {
  const multiCompany =
    record.multiCompany.runsMultipleCompanies === "yes" &&
    !record.multiCompany.tooManyCompanies
      ? record.multiCompany
      : record.multiCompany.tooManyCompanies
        ? { ...record.multiCompany, runsMultipleCompanies: "yes" as const }
        : null;
  return {
    contact: record.contact,
    profile: record.profile,
    likert: record.likert,
    likertByCompany:
      Object.keys(record.likertByCompany).length > 0 ? record.likertByCompany : undefined,
    risks: record.risks,
    risksByCompany:
      Object.keys(record.risksByCompany).length > 0 ? record.risksByCompany : undefined,
    impact: record.impact,
    outcomes: record.outcomes,
    outcomeOther: record.outcomeOther,
    timeline: record.timeline,
    hrisInterest: record.hrisInterest === true,
    completedAt: record.completedAt,
    submissionId: record.submissionId,
    systems: record.systemsSubmittedAt ? record.systems : null,
    multiCompany,
  };
}

export function systemsFingerprint(answers: SystemsAnswers): string {
  return JSON.stringify(answers);
}

export function alreadySentPriorities(record: AssessmentRecord): boolean {
  if (!hasPriorities(record) || !record.prioritiesSubmittedAt) return false;
  return record.prioritiesFingerprint === prioritiesFingerprint(record);
}

export async function postResultsPriorities(
  record: AssessmentRecord
): Promise<{ ok: boolean; status: number }> {
  const submissionId = record.submissionId?.trim();
  if (!submissionId) return { ok: true, status: 200 };
  const response = await fetch("/api/results-record", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      submissionId,
      priorities: {
        outcomes: record.outcomes,
        outcomeOther: record.outcomeOther,
        timeline: record.timeline,
        interest: record.interest,
      },
    }),
  });
  return { ok: response.ok, status: response.status };
}

export async function postAssessmentLead(
  record: AssessmentRecord
): Promise<{
  ok: boolean;
  status: number;
  error?: string;
  rateLimited?: boolean;
}> {
  const response = await fetch("/api/leads", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(assessmentLeadBody(record)),
  });
  const data = (await response.json().catch(() => null)) as {
    error?: string;
    code?: string;
  } | null;
  if (isAssessmentRateLimitedResponse(response.status, data)) {
    return {
      ok: false,
      status: response.status,
      rateLimited: true,
      error: data?.error,
    };
  }
  if (!response.ok) {
    return {
      ok: false,
      status: response.status,
      error:
        response.status === 503
          ? "We could not send your priorities just now. Please email staceykay@scalemakerhr.com or use the scheduling link."
          : data?.error ||
            "Your priorities could not be sent. Please try again or email staceykay@scalemakerhr.com.",
    };
  }
  return { ok: true, status: response.status };
}
