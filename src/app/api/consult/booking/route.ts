import { NextRequest, NextResponse } from "next/server";
import { isAssessmentId } from "@/lib/consult-intake";
import { getConsultStore } from "@/lib/consult-store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const assessmentId =
    body && typeof body === "object" && typeof (body as { assessmentId?: unknown }).assessmentId === "string"
      ? (body as { assessmentId: string }).assessmentId.trim()
      : "";
  if (!isAssessmentId(assessmentId)) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const record = await getConsultStore().markBookingClicked(assessmentId);
  if (!record) {
    return NextResponse.json({ ok: false, error: "Book after payment is confirmed." }, { status: 409 });
  }
  return NextResponse.json({ ok: true, bookingClickedAt: record.bookingClickedAt });
}
