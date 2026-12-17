import { tryBuildMultiCompanyPlanOutlineAttachment } from "@/lib/plan-outline-pdf";
import { multiCompanyOutlineTracks } from "@/lib/multi-company-plan-outline";
import {
  renderMultiCompanyProspectResultsEmail,
  shouldAttachMultiCompanyOutline,
  withOutlineAttachmentNote,
} from "@/lib/multi-company-results-email";
import { routingForRecord, scorecardForEmailRecord } from "@/lib/multi-company-plan";
import { readMultiCompanyFromBody } from "@/lib/multi-company-server";
import { scoreAssessment } from "@/lib/scoring";
import { emptyRecord, type AssessmentRecord } from "@/lib/storage";
import type { MultiCompanyRoutingResult } from "@/lib/multi-company-routing";
import type { ProspectEmail } from "@/lib/results-email";
import { sendResendEmail, type ResendAttachment } from "@/lib/resend";
import { RESULTS_FROM, RESULTS_REPLY_TO } from "@/lib/results-email";

export function assessmentRecordFromEmailBody(body: Record<string, unknown>): AssessmentRecord | null {
  const multiBundle = readMultiCompanyFromBody({ multiCompany: body.multiCompany });
  if (!multiBundle) return null;
  return {
    ...emptyRecord(),
    multiCompany: multiBundle.state,
    likertByCompany:
      body.likertByCompany && typeof body.likertByCompany === "object" && !Array.isArray(body.likertByCompany)
        ? (body.likertByCompany as AssessmentRecord["likertByCompany"])
        : {},
    risksByCompany:
      body.risksByCompany && typeof body.risksByCompany === "object" && !Array.isArray(body.risksByCompany)
        ? (body.risksByCompany as AssessmentRecord["risksByCompany"])
        : {},
    likert:
      body.likert && typeof body.likert === "object" && !Array.isArray(body.likert)
        ? (body.likert as AssessmentRecord["likert"])
        : {},
    risks: Array.isArray(body.risks) ? body.risks.map(String) : [],
    completedAt: new Date().toISOString(),
  };
}

export function combinedScoresForMultiEmail(
  record: AssessmentRecord,
  scorecard: NonNullable<ReturnType<typeof scorecardForEmailRecord>>
) {
  const base = scoreAssessment(record.likert, record.risks);
  if (!scorecard.combined.overallAvailable || scorecard.combined.overallPercent === null) {
    return { ...base, overallAvailable: scorecard.combined.overallAvailable };
  }
  return {
    ...base,
    percent: scorecard.combined.overallPercent,
    displayPercent: scorecard.combined.overallDisplayPercent,
    tier: scorecard.combined.tier,
    overallAvailable: true,
    areasWorthExploring: scorecard.combined.categories
      .filter((category) => category.enough)
      .sort((a, b) => (a.percent ?? 0) - (b.percent ?? 0))
      .slice(0, 2),
    categories: scorecard.combined.categories,
  };
}

export async function deliverMultiCompanyProspectEmail(
  input: {
    firstName?: string;
    lastName?: string;
    email: string;
    assessmentId?: string;
    origin?: string;
    record: AssessmentRecord;
    routing: MultiCompanyRoutingResult;
  },
  fetchImpl: typeof fetch = fetch
): Promise<{ ok: boolean; status: number; error?: string; skipped?: "missing-key" }> {
  const scorecard = scorecardForEmailRecord(input.record);
  if (!scorecard) {
    return { ok: false, status: 400, error: "Multi-company results are not available." };
  }
  const combinedScores = combinedScoresForMultiEmail(input.record, scorecard);
  let message: ProspectEmail = renderMultiCompanyProspectResultsEmail({
    firstName: input.firstName,
    lastName: input.lastName,
    email: input.email,
    assessmentId: input.assessmentId,
    origin: input.origin,
    scorecard,
    routing: input.routing,
    combinedScores,
  });

  let attachments: ResendAttachment[] | undefined;
  if (shouldAttachMultiCompanyOutline(combinedScores)) {
    const tracks = multiCompanyOutlineTracks({
      scorecard,
      routing: input.routing,
      companies: input.record.multiCompany.companies,
      firstName: input.firstName,
      lastName: input.lastName,
      origin: input.origin,
      assessmentId: input.assessmentId,
    });
    if (tracks.length) {
      try {
        const attachment = await tryBuildMultiCompanyPlanOutlineAttachment(tracks);
        if (attachment) {
          attachments = [attachment];
          message = withOutlineAttachmentNote(message);
        }
      } catch (error) {
        const detail = error instanceof Error ? error.message : String(error);
        console.error(
          `Multi-company plan outline PDF failed; sending results email without attachment. ${detail}`
        );
      }
    }
  }

  const result = await sendResendEmail(
    {
      from: RESULTS_FROM,
      to: [input.email],
      replyTo: RESULTS_REPLY_TO,
      subject: message.subject,
      html: message.html,
      text: message.text,
      attachments,
    },
    fetchImpl
  );
  if (result.skipped) {
    return {
      ...result,
      error: "We couldn't email your results just now. Please try again in a moment.",
    };
  }
  if (result.ok) return { ok: true, status: result.status };
  return {
    ok: false,
    status: result.status,
    error: result.error || "We couldn't email your results just now. Please try again.",
  };
}

export function routingForEmailRecord(record: AssessmentRecord): MultiCompanyRoutingResult {
  return routingForRecord(record);
}