import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { NextRequest } from "next/server";
import { GET } from "@/app/api/consult/session/route";
import { resetConsultStoreForTests } from "@/lib/consult-store";
import { resetGoogleCalendarCredentialsStoreForTests } from "@/lib/google-calendar-credentials-store";

const original = { ...process.env };

describe("GET /api/consult/session", () => {
  afterEach(() => {
    process.env = { ...original };
    resetConsultStoreForTests();
    resetGoogleCalendarCredentialsStoreForTests();
  });

  it("returns site booking path and booked state after booking", async () => {
    process.env.CONSULT_STORE = "memory";
    process.env.GOOGLE_CALENDAR_MOCK = "1";
    const store = (await import("@/lib/consult-store")).getConsultStore();
    await store.markPaid({
      assessmentId: "assessment-12345678",
      email: "jordan@example.com",
      customerName: "Jordan",
      stripeSessionId: "cs_test_session",
      selectedAreas: ["foundation", "leadership"],
      amountCents: 34900,
    });
    const before = await GET(
      new NextRequest("http://localhost:43127/api/consult/session?session_id=cs_test_session")
    );
    const beforeBody = (await before.json()) as {
      bookingPath?: string;
      booked?: boolean;
      calendarConnected?: boolean;
    };
    assert.match(beforeBody.bookingPath ?? "", /\/assessment\/consult\/book\?session_id=/);
    assert.equal(beforeBody.booked, false);
    assert.equal(beforeBody.calendarConnected, true);

    await store.bookConsult({
      assessmentId: "assessment-12345678",
      bookingStart: "2026-02-01T17:00:00.000Z",
      bookingEventId: "evt_1",
    });
    const after = await GET(
      new NextRequest("http://localhost:43127/api/consult/session?session_id=cs_test_session")
    );
    const afterBody = (await after.json()) as { booked?: boolean };
    assert.equal(afterBody.booked, true);
  });
});