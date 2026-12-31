import { NextRequest, NextResponse } from "next/server";
import {
  claimResultsEmail,
  finishResultsEmail,
  publicResultsEmailError,
} from "@/lib/results-email-guard";
import { deliverProspectEmail, renderProspectResultsEmail, RESULTS_UNAVAILABLE } from "@/lib/results-email";
import {
  assessmentRecordFromEmailBody,
  deliverMultiCompanyProspectEmail,
  routingForEmailRecord,
} from "@/lib/multi-company-results-email-delivery";
import { scoreAssessment } from "@/lib/scoring";
import { issueAssessmentResumeToken } from "@/lib/assessment-resume-token";
import { scoreMultiCompanyAssessment } from "@/lib/multi-company-assessment";
import { readMultiCompanyFromBody } from "@/lib/multi-company-server";
import { saveResultsRecord, type StoredMultiCompany } from "@/lib/results-record";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const FAILURE =
  "We couldn't email your results just now. Please try again.";

function answeredLikert(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const likert: Record<string, string> = {};
  for (const [key, answer] of Object.entries(value)) {
    if (typeof answer === "string" && answer.trim()) likert[key] = answer;
  }
  return likert;
}

function hasScoredAnswers(body: Record<string, unknown>): boolean {
  if (Object.keys(answeredLikert(body.likert)).length > 0) return true;
  const byCompany = body.likertByCompany;
  if (!byCompany || typeof byCompany !== "object" || Array.isArray(byCompany)) return false;
  for (const row of Object.values(byCompany)) {
    if (Object.keys(answeredLikert(row)).length > 0) return true;
  }
  return false;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const contact = body?.contact ?? {};
    const contactEmail = typeof contact.email === "string" ? contact.email.trim() : "";
    const topLevelEmail = typeof body?.email === "string" ? body.email.trim() : "";
    const email = contactEmail || topLevelEmail;
    const firstName = typeof contact.firstName === "string" ? contact.firstName : "";
    const submissionId = typeof body?.submissionId === "string" ? body.submissionId.trim() : "";
    if (!email || !submissionId) {
      return NextResponse.json(
        { ok: false, error: "Missing the email or submission id.", retryAllowed: false },
        { status: 400 }
      );
    }

  const bodyRecord = body && typeof body === "object" && !Array.isArray(body) ? body : {};
    if (!hasScoredAnswers(bodyRecord)) {
      return NextResponse.json(
        { ok: false, error: RESULTS_UNAVAILABLE, retryAllowed: false, code: "results_unavailable" },
        { status: 404 }
      );
    }

    const likert = answeredLikert(body?.likert);
    const risks = Array.isArray(body?.risks) ? body.risks.map(String) : [];

    const profile =
      body?.profile && typeof body.profile === "object" && !Array.isArray(body.profile)
        ? (body.profile as Record<string, string>)
        : undefined;

    const multiBundle = readMultiCompanyFromBody({ multiCompany: body?.multiCompany });
    let storedMulti: StoredMultiCompany | undefined;
    if (multiBundle) {
      const rawGroupId =
        typeof body?.multiCompany === "object" &&
        body.multiCompany &&
        typeof (body.multiCompany as { groupId?: string }).groupId === "string"
          ? (body.multiCompany as { groupId: string }).groupId.trim()
          : "";
      storedMulti = {
        groupId: rawGroupId || submissionId,
        runsMultipleCompanies: "yes",
        companies: multiBundle.state.companies,
        sharing: multiBundle.state.sharing,
        routing: multiBundle.routing,
      };
    }

    await saveResultsRecord({
      submissionId,
      likert,
      risks,
      firstName,
      lastName: typeof contact.lastName === "string" ? contact.lastName : "",
      email,
      savedAt: new Date().toISOString(),
      profile,
      multiCompany: storedMulti,
    });

    const claim = await claimResultsEmail(submissionId);
    if (claim.action === "already-sent") {
      return NextResponse.json({ ok: true, alreadySent: true, sentTo: email });
    }
    if (claim.action === "exhausted") {
      return NextResponse.json(
        {
          ok: false,
          error: "These results could not be emailed again from this page.",
          retryAllowed: false,
        },
        { status: 409 }
      );
    }
    if (claim.action === "in-flight") {
      return NextResponse.json(
        { ok: false, error: FAILURE, retryAllowed: true },
        { status: 409 }
      );
    }

    const lastName = typeof contact.lastName === "string" ? contact.lastName : "";
    const origin = request.nextUrl.origin;
    const multiRecord = assessmentRecordFromEmailBody(bodyRecord);
    const multiScorecard =
      multiRecord && multiBundle ? scoreMultiCompanyAssessment(multiRecord) : null;
    const insufficientForResume = multiScorecard
      ? !multiScorecard.combined.overallAvailable
      : !scoreAssessment(likert, risks).overallAvailable;

    try {
      const result =
        multiRecord && multiBundle
          ? await deliverMultiCompanyProspectEmail(
              {
                firstName,
                lastName,
                email,
                assessmentId: submissionId,
                origin,
                record: multiRecord,
                routing: routingForEmailRecord(multiRecord),
              },
              fetch
            )
          : await (async () => {
              const scores = scoreAssessment(likert, risks);
              const message = renderProspectResultsEmail({
                firstName,
                lastName,
                email,
                assessmentId: submissionId,
                origin,
                scores,
              });
              return deliverProspectEmail(message, email, fetch, {
                scores,
                firstName,
                lastName,
                origin,
                assessmentId: submissionId,
              });
            })();

      if (!result.ok) {
        const finished = await finishResultsEmail(submissionId, "failed");
        return NextResponse.json(
          { ok: false, error: result.error ?? FAILURE, retryAllowed: finished.attempts < 2 },
          { status: 502 }
        );
      }
      await finishResultsEmail(submissionId, "sent");
      const resumeToken = insufficientForResume
        ? issueAssessmentResumeToken(submissionId)
        : null;
      return NextResponse.json({
        ok: true,
        sentTo: email,
        ...(resumeToken ? { resumeToken } : {}),
      });
    } catch (error) {
      console.error(`Prospect results email failed. ${publicResultsEmailError(error)}`);
      const finished = await finishResultsEmail(submissionId, "failed");
      return NextResponse.json(
        { ok: false, error: FAILURE, retryAllowed: finished.attempts < 2 },
        { status: 502 }
      );
    }
  } catch (error) {
    console.error(`Results email request failed. ${publicResultsEmailError(error)}`);
    return NextResponse.json(
      { ok: false, error: "Could not email these results.", retryAllowed: true },
      { status: 400 }
    );
  }
}