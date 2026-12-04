import { NextRequest, NextResponse } from "next/server";
import { isDevFixtureAllowed } from "@/lib/dev-only";
import { getConsultStore } from "@/lib/consult-store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  if (!isDevFixtureAllowed() || process.env.CONSULT_BOOKING_FIXTURES !== "1") {
    return NextResponse.json({ ok: false }, { status: 404 });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    body = {};
  }
  const source = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const assessmentId =
    typeof source.assessmentId === "string" ? source.assessmentId : "assessment-12345678";
  const sessionId = typeof source.sessionId === "string" ? source.sessionId : "cs_test_screenshot";
  const booked = Boolean(source.booked);
  const store = getConsultStore();
  await store.upsertPending({
    assessmentId,
    email: "screenshot@example.com",
    customerName: "Screenshot Client",
    stripeSessionId: sessionId,
    selectedAreas: ["foundation", "leadership"],
    amountCents: 34900,
  });
  const paid = await store.markPaid({
    assessmentId,
    email: "screenshot@example.com",
    customerName: "Screenshot Client",
    stripeSessionId: sessionId,
    selectedAreas: ["foundation", "leadership"],
    amountCents: 34900,
  });
  if (booked && paid.record) {
    await store.bookConsult({
      assessmentId,
      bookingStart: new Date(Date.now() + 3 * 86400000).toISOString(),
      bookingEventId: "mock-booked-event",
    });
  }
  return NextResponse.json({
    ok: true,
    assessmentId,
    sessionId,
    bookUrl: `/assessment/consult/book?session_id=${encodeURIComponent(sessionId)}`,
    successUrl: `/assessment/consult/success?session_id=${encodeURIComponent(sessionId)}`,
  });
}