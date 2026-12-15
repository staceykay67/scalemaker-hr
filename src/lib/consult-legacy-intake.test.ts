import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { legacyIntakeRedirectPath } from "@/lib/consult-legacy-intake";
import { resetConsultStoreForTests } from "@/lib/consult-store";

const original = { ...process.env };

describe("legacyIntakeRedirectPath", () => {
  afterEach(() => {
    process.env = { ...original };
    resetConsultStoreForTests();
  });

  it("returns null for invalid or unpaid assessments", async () => {
    process.env.CONSULT_STORE = "memory";
    assert.equal(await legacyIntakeRedirectPath(""), null);
    assert.equal(await legacyIntakeRedirectPath("not-an-id"), null);
    assert.equal(await legacyIntakeRedirectPath("assessment-12345678"), null);
  });

  it("sends paid unbooked consults to the booking page", async () => {
    process.env.CONSULT_STORE = "memory";
    const store = (await import("@/lib/consult-store")).getConsultStore();
    await store.markPaid({
      assessmentId: "assessment-12345678",
      email: "jordan@example.com",
      customerName: "Jordan",
      stripeSessionId: "cs_legacy_unbooked",
      selectedAreas: ["foundation"],
      amountCents: 24900,
    });
    const path = await legacyIntakeRedirectPath("assessment-12345678");
    assert.match(path ?? "", /\/assessment\/consult\/book\?session_id=cs_legacy_unbooked/);
  });

  it("sends booked consults to follow-up when a resume token exists", async () => {
    process.env.CONSULT_STORE = "memory";
    const store = (await import("@/lib/consult-store")).getConsultStore();
    await store.markPaid({
      assessmentId: "assessment-87654321",
      email: "jordan@example.com",
      customerName: "Jordan",
      stripeSessionId: "cs_legacy_booked",
      selectedAreas: ["foundation"],
      amountCents: 24900,
    });
    await store.bookConsult({
      assessmentId: "assessment-87654321",
      bookingStart: "2026-02-01T17:00:00.000Z",
      bookingEventId: "evt_legacy",
    });
    const record = await store.ensureResumeToken("assessment-87654321");
    assert.ok(record?.intakeResumeToken);
    const path = await legacyIntakeRedirectPath("assessment-87654321");
    assert.match(path ?? "", new RegExp(`/assessment/consult/follow-up\\?t=${record!.intakeResumeToken}`));
  });
});