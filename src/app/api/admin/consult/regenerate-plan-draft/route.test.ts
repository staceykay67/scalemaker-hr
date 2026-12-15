import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/admin/consult/regenerate-plan-draft/route";
import { sampleIntake } from "@/lib/consult-intake";
import { ADMIN_SECRET_HEADER } from "@/lib/google-calendar-admin-auth";
import { getConsultStore, resetConsultStoreForTests } from "@/lib/consult-store";

const original = { ...process.env };
const assessmentId = "assessment-12345678";

function request(body: unknown, headers?: Record<string, string>) {
  return new NextRequest("http://localhost:43127/api/admin/consult/regenerate-plan-draft", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

async function seedBookedIntakeComplete() {
  const store = getConsultStore();
  await store.markPaid({
    assessmentId,
    email: "jordan@example.com",
    customerName: "Jordan Lee",
    stripeSessionId: "cs_test_admin_regen",
    selectedAreas: ["foundation", "leadership"],
    amountCents: 24900,
  });
  await store.saveIntake(assessmentId, sampleIntake(), { markComplete: true });
  await store.bookConsult({
    assessmentId,
    bookingStart: new Date("2026-12-10T18:00:00.000Z").toISOString(),
    bookingEventId: "evt_admin_1",
  });
}

describe("POST /api/admin/consult/regenerate-plan-draft", () => {
  afterEach(() => {
    process.env = { ...original };
    resetConsultStoreForTests();
  });

  it("returns 401 when the admin secret is missing or wrong", async () => {
    process.env.CONSULT_STORE = "memory";
    process.env.GOOGLE_CALENDAR_ADMIN_SECRET = "expected-admin-secret";
    await seedBookedIntakeComplete();

    const missing = await POST(request({ assessmentId }));
    assert.equal(missing.status, 401);

    const wrong = await POST(
      request({ assessmentId }, { [ADMIN_SECRET_HEADER]: "not-the-secret" })
    );
    assert.equal(wrong.status, 401);
  });

  it("returns 409 when a plan Google Doc already exists", async () => {
    process.env.CONSULT_STORE = "memory";
    process.env.GOOGLE_CALENDAR_ADMIN_SECRET = "expected-admin-secret";
    await seedBookedIntakeComplete();
    await getConsultStore().savePlanGoogleDocId(assessmentId, "doc_existing");

    const response = await POST(
      request({ assessmentId }, { [ADMIN_SECRET_HEADER]: "expected-admin-secret" })
    );
    const body = (await response.json()) as { error?: string };
    assert.equal(response.status, 409);
    assert.match(body.error ?? "", /already exists/i);
  });

  it("returns 409 when the consult is not booked with intake complete", async () => {
    process.env.CONSULT_STORE = "memory";
    process.env.GOOGLE_CALENDAR_ADMIN_SECRET = "expected-admin-secret";
    await getConsultStore().markPaid({
      assessmentId,
      email: "jordan@example.com",
      customerName: "Jordan Lee",
      stripeSessionId: "cs_test_unbooked",
      selectedAreas: ["foundation", "leadership"],
      amountCents: 24900,
    });

    const response = await POST(
      request({ assessmentId }, { [ADMIN_SECRET_HEADER]: "expected-admin-secret" })
    );
    assert.equal(response.status, 409);
  });
});