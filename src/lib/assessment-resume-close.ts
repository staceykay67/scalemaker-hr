import { UPDATE_YOUR_ANSWERS_LABEL } from "@/lib/assessment-resume-copy";
import {
  assessmentResumeSigningConfigured,
  assessmentResumeUrl,
  issueAssessmentResumeToken,
} from "@/lib/assessment-resume-token";
import { INSUFFICIENT_RESULTS_CLOSE } from "@/lib/plan-pricing";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function insufficientResultsCloseParts(input: {
  origin?: string;
  assessmentId?: string;
  env?: Record<string, string | undefined>;
}): { text: string[]; html: string[]; resumeToken: string | null } {
  const base = INSUFFICIENT_RESULTS_CLOSE;
  const env = input.env ?? process.env;
  const submissionId = input.assessmentId?.trim();
  let resumeToken: string | null = null;
  if (submissionId && assessmentResumeSigningConfigured(env)) {
    resumeToken = issueAssessmentResumeToken(submissionId, env);
  }
  if (!resumeToken) {
    return {
      resumeToken: null,
      text: [base],
      html: [`<p>${escapeHtml(base)}</p>`],
    };
  }
  const url = assessmentResumeUrl(input.origin, resumeToken);
  return {
    resumeToken,
    text: [base, "", `${UPDATE_YOUR_ANSWERS_LABEL}:`, url],
    html: [
      `<p>${escapeHtml(base)}</p>`,
      `<p><a href="${escapeHtml(url)}" style="display:inline-block;background:#0b422c;color:#ffffff;text-decoration:none;padding:12px 18px;border-radius:8px;font-family:Arial,sans-serif;font-weight:700;">${escapeHtml(UPDATE_YOUR_ANSWERS_LABEL)}</a></p>`,
    ],
  };
}