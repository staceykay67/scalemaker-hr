import { NextRequest, NextResponse } from "next/server";
import { intakePathFor } from "@/lib/consult-copy";
import { isAssessmentId } from "@/lib/consult-intake";
import { paidBookingUrl } from "@/lib/paid-booking";
import { quotePlanAreas } from "@/lib/plan-pricing";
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

  const quoted = quotePlanAreas(record.selectedAreas);
  const bookingUrl = quoted.ok
    ? paidBookingUrl({
        callMinutes: quoted.quote.callMinutes,
        name: record.customerName,
        email: record.email,
      })
    : null;

  return NextResponse.json({
    ok: true,
    paid: Boolean(record.paidAt),
    assessmentId: record.assessmentId,
    email: record.email,
    customerName: record.customerName,
    areas: quoted.ok ? quoted.quote.areas : record.selectedAreas,
    areaNames: quoted.ok ? quoted.quote.areaNames : [],
    amountCents: quoted.ok ? quoted.quote.amountCents : record.amountCents,
    priceLabel: quoted.ok ? quoted.quote.priceLabel : null,
    callMinutes: quoted.ok ? quoted.quote.callMinutes : null,
    callLabel: quoted.ok ? quoted.quote.callLabel : null,
    totalLine: quoted.ok ? quoted.quote.totalLine : null,
    bookLabel: quoted.ok ? quoted.quote.bookLabel : null,
    bookingUrl,
    intakePath: intakePathFor(record.assessmentId),
  });
}
