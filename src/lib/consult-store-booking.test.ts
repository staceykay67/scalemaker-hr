import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { MemoryConsultStore } from "@/lib/consult-store";

describe("consult store one-booking guard", () => {
  it("books only once per paid consult", async () => {
    const store = new MemoryConsultStore();
    await store.markPaid({
      assessmentId: "assessment-12345678",
      email: "jordan@example.com",
      customerName: "Jordan",
      stripeSessionId: "cs_test_book",
      selectedAreas: ["foundation", "leadership"],
      amountCents: 34900,
    });
    const first = await store.bookConsult({
      assessmentId: "assessment-12345678",
      bookingStart: "2026-02-01T17:00:00.000Z",
      bookingEventId: "evt_1",
    });
    assert.equal(first.booked, true);
    const second = await store.bookConsult({
      assessmentId: "assessment-12345678",
      bookingStart: "2026-02-02T17:00:00.000Z",
      bookingEventId: "evt_2",
    });
    assert.equal(second.booked, false);
    assert.equal(second.record?.bookingEventId, "evt_1");
  });
});