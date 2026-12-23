import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/consult/book/route";
import { sampleIntake } from "@/lib/consult-intake";
import { getConsultStore, resetConsultStoreForTests } from "@/lib/consult-store";
import {
  listMockGoogleCalendarEvents,
  resetMockGoogleCalendarForTests,
} from "@/lib/google-calendar-client";

const original = { ...process.env };

describe("POST /api/consult/book", () => {
  afterEach(() => {
    process.env = { ...original };
    resetConsultStoreForTests();
    resetMockGoogleCalendarForTests();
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

    const events = listMockGoogleCalendarEvents();
    const client = events.find((event) => event.summary.startsWith("Scalemaker HR walkthrough"));
    const prep = events.find((event) => event.summary.startsWith("Prep:"));
    assert.ok(client);
    assert.equal(client.description.includes("Plan draft"), false);
    assert.equal(client.description.includes("docs.google.com"), false);
    assert.equal(client.attendees.includes("jordan@example.com"), true);
    assert.equal(client.sendUpdates, "all");
    assert.ok(prep);
    assert.equal(prep.visibility, "private");
    assert.deepEqual(prep.attendees, []);
    assert.equal(prep.sendUpdates, "none");
    assert.match(prep.description, /Client plan PDFs will be added to this event/);
    assert.equal(prep.extendedProperties?.private?.consultId, "assessment-12345678");
    const saved = await getConsultStore().getByAssessmentId("assessment-12345678");
    assert.equal(saved?.prepEventId, prep.id);
    assert.equal(saved?.bookingEventId, client.id);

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

  it("still books and emails the business profile after a complimentary payment", async () => {
    process.env.CONSULT_STORE = "memory";
    process.env.GOOGLE_CALENDAR_MOCK = "1";
    process.env.BOOKING_MIN_NOTICE_HOURS = "0";
    process.env.BOOKING_WINDOW_DAYS = "21";
    process.env.RESEND_API_KEY = "test-resend-key";
    const subjects: string[] = [];
    const bodies: string[] = [];
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("api.resend.com")) {
        const body = JSON.parse(String(init?.body ?? "{}")) as { subject?: string; text?: string };
        if (body.subject) subjects.push(body.subject);
        if (body.text) bodies.push(body.text);
        return new Response("{}", { status: 200 });
      }
      return originalFetch(input, init);
    }) as typeof fetch;

    try {
      const store = getConsultStore();
      await store.markPaid({
        assessmentId: "assessment-comp-1234",
        email: "jordan@example.com",
        customerName: "Jordan",
        stripeSessionId: "cs_test_comp_book",
        selectedAreas: ["foundation", "leadership"],
        amountCents: 0,
      });
      const { generateCandidateSlots } = await import("@/lib/consult-booking-slots");
      const slot = generateCandidateSlots({ durationMinutes: 60 })[0];
      assert.ok(slot);
      const response = await POST(
        new NextRequest("http://localhost:43127/api/consult/book", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            session_id: "cs_test_comp_book",
            start: slot.start,
            intake: sampleIntake({ website: "", noWebsite: true }),
          }),
        })
      );
      assert.equal(response.status, 200);
      assert.equal(
        subjects.some((subject) => subject.includes("Business profile")),
        true
      );
      assert.match(bodies.join("\n"), /Complimentary promotion/);
      assert.ok(listMockGoogleCalendarEvents().some((event) => event.summary.startsWith("Prep:")));
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("does not email Stacey a walkthrough-booked or booking-time plan draft note", async () => {
    process.env.CONSULT_STORE = "memory";
    process.env.GOOGLE_CALENDAR_MOCK = "1";
    process.env.BOOKING_MIN_NOTICE_HOURS = "0";
    process.env.BOOKING_WINDOW_DAYS = "21";
    process.env.RESEND_API_KEY = "test-resend-key";
    const subjects: string[] = [];
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("api.resend.com")) {
        const body = JSON.parse(String(init?.body ?? "{}")) as { subject?: string };
        if (body.subject) subjects.push(body.subject);
        return new Response("{}", { status: 200 });
      }
      return originalFetch(input, init);
    }) as typeof fetch;

    try {
      const store = getConsultStore();
      await store.markPaid({
        assessmentId: "assessment-mail-1234",
        email: "jordan@example.com",
        customerName: "Jordan",
        stripeSessionId: "cs_test_mail",
        selectedAreas: ["foundation", "leadership"],
        amountCents: 34900,
      });
      const { generateCandidateSlots } = await import("@/lib/consult-booking-slots");
      const slot = generateCandidateSlots({ durationMinutes: 60 })[0];
      assert.ok(slot);
      const response = await POST(
        new NextRequest("http://localhost:43127/api/consult/book", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            session_id: "cs_test_mail",
            start: slot.start,
            intake: sampleIntake({ website: "", noWebsite: true }),
          }),
        })
      );
      assert.equal(response.status, 200);
      assert.equal(
        subjects.some((subject) => subject.startsWith("Walkthrough booked")),
        false
      );
      assert.equal(
        subjects.some((subject) => /^Plan draft assessment-/.test(subject)),
        false
      );
      assert.equal(
        subjects.some((subject) => subject.startsWith("Plan draft complete")),
        false
      );
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});