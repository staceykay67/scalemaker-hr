import { NextRequest, NextResponse } from "next/server";
import { isDevFixtureAllowed } from "@/lib/dev-only";
import { emptyIntake, type IntakeAnswers } from "@/lib/consult-intake";
import { mergeIntake } from "@/lib/consult-intake-phases";
import { getConsultStore } from "@/lib/consult-store";
import { saveResultsRecord, type StoredResults } from "@/lib/results-record";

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
  const amountCents =
    typeof source.amountCents === "number" && Number.isFinite(source.amountCents)
      ? source.amountCents
      : 34900;
  const store = getConsultStore();
  await store.upsertPending({
    assessmentId,
    email: "screenshot@example.com",
    customerName: "Screenshot Client",
    stripeSessionId: sessionId,
    selectedAreas: ["foundation", "leadership"],
    amountCents,
  });
  const paid = await store.markPaid({
    assessmentId,
    email: "screenshot@example.com",
    customerName: "Screenshot Client",
    stripeSessionId: sessionId,
    selectedAreas: ["foundation", "leadership"],
    amountCents,
  });
  if (booked && paid.record) {
    await store.bookConsult({
      assessmentId,
      bookingStart: new Date(Date.now() + 3 * 86400000).toISOString(),
      bookingEventId: "mock-booked-event",
    });
  }
  if (source.intake && typeof source.intake === "object" && !Array.isArray(source.intake) && paid) {
    const intake = mergeIntake(emptyIntake(), source.intake as Partial<IntakeAnswers>);
    await store.saveIntake(assessmentId, intake, { markComplete: false });
  }
  const resultsRecord = source.resultsRecord;
  if (resultsRecord && typeof resultsRecord === "object" && !Array.isArray(resultsRecord)) {
    const base = resultsRecord as StoredResults;
    if (base.submissionId?.trim()) {
      await saveResultsRecord({
        submissionId: base.submissionId.trim(),
        likert: base.likert ?? { q7: "agree" },
        risks: base.risks ?? [],
        firstName: base.firstName ?? "Screenshot",
        lastName: base.lastName ?? "Client",
        email: base.email ?? "screenshot@example.com",
        savedAt: base.savedAt ?? new Date().toISOString(),
        multiCompany: base.multiCompany ?? undefined,
        profile: base.profile,
      });
    }
  }
  return NextResponse.json({
    ok: true,
    assessmentId,
    sessionId,
    bookUrl: `/assessment/consult/book?session_id=${encodeURIComponent(sessionId)}`,
    successUrl: `/assessment/consult/success?session_id=${encodeURIComponent(sessionId)}`,
  });
}