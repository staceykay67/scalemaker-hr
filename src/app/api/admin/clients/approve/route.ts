import { NextRequest, NextResponse } from "next/server";
import {
  approveClientAsAdmin,
  readClientApproveStatus,
  type ClientApproveInput,
} from "@/lib/client-platform-approve";
import { isAssessmentId } from "@/lib/consult-intake";
import {
  authorizedGoogleCalendarAdmin,
  googleCalendarAdminSecret,
} from "@/lib/google-calendar-admin-auth";
import type { AssessmentSubmissionSource } from "@/lib/assessment-submissions-store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function unauthorized() {
  return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
}

function adminGate(request: NextRequest): NextResponse | null {
  if (!googleCalendarAdminSecret()) {
    console.warn("Client approve refused: GOOGLE_CALENDAR_ADMIN_SECRET is not set.");
    return unauthorized();
  }
  if (!authorizedGoogleCalendarAdmin(request)) {
    console.warn("Client approve refused: invalid or missing admin credentials.");
    return unauthorized();
  }
  return null;
}

function parseSource(value: unknown): AssessmentSubmissionSource | undefined {
  if (value === "referral") return "referral";
  if (value === "consultant_hosted") return "consultant_hosted";
  if (value === "website") return "website";
  return undefined;
}

function queryInput(request: NextRequest): ClientApproveInput {
  const params = request.nextUrl.searchParams;
  return {
    assessmentId: params.get("assessmentId")?.trim() || undefined,
    workEmail: params.get("workEmail")?.trim() || undefined,
  };
}

async function parsePostBody(request: NextRequest): Promise<ClientApproveInput | NextResponse> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Request body is missing." }, { status: 400 });
  }
  const source = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const assessmentId =
    typeof source.assessmentId === "string" ? source.assessmentId.trim() : undefined;
  const workEmail = typeof source.workEmail === "string" ? source.workEmail.trim() : undefined;
  const companyName =
    typeof source.companyName === "string" ? source.companyName.trim() : undefined;
  if (assessmentId && !isAssessmentId(assessmentId)) {
    return NextResponse.json({ ok: false, error: "Invalid assessmentId." }, { status: 400 });
  }
  if (!assessmentId && !workEmail) {
    return NextResponse.json(
      { ok: false, error: "assessmentId or workEmail is required." },
      { status: 400 }
    );
  }
  return {
    assessmentId,
    workEmail,
    companyName,
    source: parseSource(source.source),
  };
}

export async function GET(request: NextRequest) {
  const blocked = adminGate(request);
  if (blocked) return blocked;
  const input = queryInput(request);
  if (!input.assessmentId && !input.workEmail) {
    return NextResponse.json(
      { ok: false, error: "assessmentId or workEmail query parameter is required." },
      { status: 400 }
    );
  }
  if (input.assessmentId && !isAssessmentId(input.assessmentId)) {
    return NextResponse.json({ ok: false, error: "Invalid assessmentId." }, { status: 400 });
  }
  const result = await readClientApproveStatus(input);
  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.error }, { status: result.status ?? 400 });
  }
  return NextResponse.json(result);
}

export async function POST(request: NextRequest) {
  const blocked = adminGate(request);
  if (blocked) return blocked;
  const parsed = await parsePostBody(request);
  if (parsed instanceof NextResponse) return parsed;
  const result = await approveClientAsAdmin(parsed);
  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.error }, { status: result.status ?? 400 });
  }
  return NextResponse.json(result);
}