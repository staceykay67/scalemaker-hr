import { randomUUID } from "node:crypto";
import { after, NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";
import {
  assessmentRateLimitedPayload,
  CONTACT_PATH,
  consumeAssessmentRateLimit,
  getClientIp,
  peekAssessmentRateLimit,
} from "@/lib/assessment-rate-limit";
import { buildAssessmentFormspreePayload, type AssessmentLeadInput } from "@/lib/form-payloads";
import { readBookingTopic } from "@/lib/booking-topics";
import { readEmployeeBand } from "@/lib/employee-band";
import { readHrisInterest } from "@/lib/hris-interest";
import { getFormspreeEndpoint, submitToFormspree } from "@/lib/formspree";
import { scheduleAssessmentSubmissionSave } from "@/lib/assessment-submissions-store";
import { postAssessmentToHris } from "@/lib/hris-assessment-ingest";
import {
  legacyProfileFromMultiCompany,
  readMultiCompanyFromBody,
} from "@/lib/multi-company-server";
import { readSystemsAnswers } from "@/lib/systems-data";
import { isConsultantHostRequest } from "@/lib/consultant-host-session";
import type { AssessmentSubmissionSource } from "@/lib/assessment-submissions-store";
import { systemsMapEnabled } from "@/lib/systems-flag";
import { issueAssessmentResumeToken } from "@/lib/assessment-resume-token";
import { scoreAssessment } from "@/lib/scoring";

function rateLimitedResponse(decision: Awaited<ReturnType<typeof consumeAssessmentRateLimit>>) {
  return NextResponse.json(assessmentRateLimitedPayload(decision), {
    status: 429,
    headers: {
      "Cache-Control": "no-store",
      "Retry-After": String(decision.retryAfterSeconds || 1),
    },
  });
}

export async function GET(request: NextRequest) {
  const decision = await peekAssessmentRateLimit(getClientIp(request.headers));
  return NextResponse.json(
    {
      ok: true,
      limited: decision.limited,
      remaining: decision.remaining,
      limit: decision.limit,
      retryAfterSeconds: decision.retryAfterSeconds,
      contactPath: CONTACT_PATH,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const contact = body?.contact ?? {};
    if (
      typeof contact.firstName !== "string" ||
      typeof contact.email !== "string" ||
      !contact.firstName.trim() ||
      !contact.email.trim()
    ) {
      return NextResponse.json(
        { ok: false, error: "Missing required lead details." },
        { status: 400 }
      );
    }

    const endpoint = getFormspreeEndpoint("assessment");
    if (!endpoint) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Assessment email is not connected yet. Set FORMSPREE_ASSESSMENT_ID or NEXT_PUBLIC_FORMSPREE_ASSESSMENT in the hosting environment.",
        },
        { status: 503 }
      );
    }

    const decision = await consumeAssessmentRateLimit(getClientIp(request.headers));
    if (decision.limited) {
      return rateLimitedResponse(decision);
    }

    let multiBundle = readMultiCompanyFromBody(body);
    if (multiBundle && !multiBundle.state.groupId) {
      multiBundle = {
        ...multiBundle,
        state: { ...multiBundle.state, groupId: randomUUID() },
      };
    }
    const profileSource =
      body?.profile && typeof body.profile === "object" && !Array.isArray(body.profile)
        ? (body.profile as Record<string, string>)
        : {};
    const profile =
      multiBundle && !multiBundle.routing.scopingCallOnly
        ? legacyProfileFromMultiCompany(multiBundle.state, multiBundle.routing, profileSource)
        : profileSource;

    const lead: AssessmentLeadInput = {
      contact: {
        firstName: String(contact.firstName ?? ""),
        lastName: String(contact.lastName ?? ""),
        businessName: String(contact.businessName ?? ""),
        email: String(contact.email ?? ""),
        phone: String(contact.phone ?? ""),
        issue: String(contact.issue ?? ""),
        schedule: String(contact.schedule ?? ""),
      },
      profile,
      likert: body?.likert ?? {},
      likertByCompany:
        body?.likertByCompany && typeof body.likertByCompany === "object"
          ? (body.likertByCompany as AssessmentLeadInput["likertByCompany"])
          : undefined,
      risksByCompany:
        body?.risksByCompany && typeof body.risksByCompany === "object"
          ? (body.risksByCompany as AssessmentLeadInput["risksByCompany"])
          : undefined,
      risks: Array.isArray(body?.risks) ? body.risks.map(String) : [],
      impact: body?.impact ?? {},
      outcomes: Array.isArray(body?.outcomes) ? body.outcomes.map(String) : [],
      outcomeOther: typeof body?.outcomeOther === "string" ? body.outcomeOther : "",
      timeline: typeof body?.timeline === "string" ? body.timeline : "",
      hrisInterest: readHrisInterest(body?.hrisInterest),
      employeeBand: readEmployeeBand(body?.employeeBand) || undefined,
      topic: readBookingTopic(body?.topic) || undefined,
      completedAt: body?.completedAt ?? null,
      submissionId: typeof body?.submissionId === "string" ? body.submissionId.slice(0, 80) : null,
      systems: systemsMapEnabled() ? readSystemsAnswers(body?.systems) : null,
      multiCompany: multiBundle?.state ?? null,
      multiCompanyRouting: multiBundle?.routing ?? null,
    };

    const hostSession = isConsultantHostRequest(request);
    const source: AssessmentSubmissionSource = hostSession
      ? "consultant_hosted"
      : body?.source === "referral"
        ? "referral"
        : "website";

    const result = await submitToFormspree(
      endpoint,
      buildAssessmentFormspreePayload(lead, { leadSource: source })
    );

    if (!result.ok) {
      return NextResponse.json(
        { ok: false, error: result.error ?? "Could not send the assessment lead." },
        { status: 502 }
      );
    }

    scheduleAssessmentSubmissionSave(lead, { source });

    try {
      after(() => postAssessmentToHris(lead));
    } catch {
      void postAssessmentToHris(lead);
    }

    const scores = scoreAssessment(lead.likert ?? {}, lead.risks ?? []);
    const resumeToken =
      !scores.overallAvailable && lead.submissionId
        ? issueAssessmentResumeToken(lead.submissionId)
        : null;

    return NextResponse.json({
      ok: true,
      ...(resumeToken ? { resumeToken } : {}),
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Could not send the assessment lead." },
      { status: 400 }
    );
  }
}