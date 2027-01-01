import { NextRequest, NextResponse } from "next/server";
import { readAssessmentSubmission } from "@/lib/assessment-submissions-store";
import { verifyAssessmentResumeToken } from "@/lib/assessment-resume-token";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token")?.trim() ?? "";
  if (!token) {
    return NextResponse.json(
      { ok: false, error: "Invalid resume link." },
      { status: 400, headers: NO_STORE }
    );
  }

  const verified = verifyAssessmentResumeToken(token);
  if (!verified.ok) {
    const status = verified.reason === "expired" ? 410 : 400;
    const error =
      verified.reason === "expired"
        ? "This resume link has expired. Start a new assessment or contact us for help."
        : "Invalid resume link.";
    return NextResponse.json({ ok: false, error }, { status, headers: NO_STORE });
  }

  const row = await readAssessmentSubmission(verified.submissionId);
  if (!row) {
    return NextResponse.json(
      { ok: false, error: "We could not find saved answers for this link." },
      { status: 404, headers: NO_STORE }
    );
  }

  const payload = row.payload;
  return NextResponse.json(
    {
      ok: true,
      submissionId: row.submissionId,
      likert: payload.likert ?? {},
      likertByCompany: payload.likertByCompany ?? undefined,
      risks: Array.isArray(payload.risks) ? payload.risks : [],
      risksByCompany: payload.risksByCompany ?? undefined,
    },
    { headers: NO_STORE }
  );
}