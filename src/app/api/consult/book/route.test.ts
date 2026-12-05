import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/consult/book/route";
import { sampleIntake } from "@/lib/consult-intake";
import { resetConsultStoreForTests } from "@/lib/consult-store";

const original = { ...process.env };

describe("POST /api/consult/book", () => {
  afterEach(() => {
    process.env = { ...original };
    resetConsultStoreForTests();
  });

  it("prevents a second booking for the same consult", async () => {
    process.env.CONSULT_STORE = "memory";
    process.env.GOOGLE_CALENDAR_MOCK = "1";
    process.env.BOOKING_MIN_NOTICE_HOURS = "0";
    process.env.BOOKING_WINDOW_DAYS = "21";
    const store = (await import("@/lib/consult-store")).getConsultStore();
    await store.markPaid({
      assessmentId: "assessment-12345678",
      email: "jordan@example.com",
      customerName: "Jordan",
      stripeSessionId: "cs_test_book",
      selectedAreas: ["foundation", "leadership"],
      amountCents: 34900,
    });
  const { generateCandidateSlots } = await import("@/lib/consult-booking-slots");
    const slot = generateCandidateSlots({ durationMinutes: 60 })[0];
    assert.ok(slot);

    const first = await POST(
      new NextRequest("http://localhost:43127/api/consult/book", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          session_id: "cs_test_book",
          start: slot.start,
          intake: sampleIntake(),
        }),
      })
    );
    const firstBody = (await first.json()) as { booked?: boolean };
    assert.equal(firstBody.booked, true);

    const second = await POST(
      new NextRequest("http://localhost:43127/api/consult/book", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          session_id: "cs_test_book",
          start: slot.start,
          intake: sampleIntake(),
        }),
      })
    );
    const secondBody = (await second.json()) as { alreadyBooked?: boolean };
    assert.equal(secondBody.alreadyBooked, true);
  });
});