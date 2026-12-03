import { NextRequest, NextResponse } from "next/server";
import { bookingUrlWithGuest, intakePathFor } from "@/lib/consult-copy";
import { isAssessmentId } from "@/lib/consult-intake";
import { getConsultStore } from "@/lib/consult-store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const sessionId = request.nextUrl.searchParams.get("session_id")?.trim() ?? "";
  const assessmentId = request.nextUrl.searchParams.get("assessmentId")?.trim() ?? "";
  if (!sessionId && !isAssessmentId(assessmentId)) {
    return NextResponse.json({ ok: true, paid: false });
  }

  const store = getConsultStore();
  const record = sessionId
    ? await store.getBySessionId(sessionId)
    : await store.getByAssessmentId(assessmentId);
  if (!record) {
    return NextResponse.json({ ok: true, paid: false });
  }

  return NextResponse.json({
    ok: true,
    paid: Boolean(record.paidAt),
    assessmentId: record.assessmentId,
    email: record.email,
    customerName: record.customerName,
    bookingUrl: bookingUrlWithGuest({ name: record.customerName, email: record.email }),
    intakePath: intakePathFor(record.assessmentId),
  });
}
