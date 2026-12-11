import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { sampleIntake } from "@/lib/consult-intake";
import { runIntakeNotifyAndDraft } from "@/lib/consult-intake-pipeline";
import { reconcileConsultPrepEvents } from "@/lib/consult-prep-sync";
import { getConsultStore, resetConsultStoreForTests } from "@/lib/consult-store";
import {
  createPrepCalendarEvent,
  readMockGoogleCalendarEvent,
  resetMockGoogleCalendarForTests,
  seedMockGoogleCalendarEvent,
  type MockCalendarEvent,
} from "@/lib/google-calendar-client";

const original = { ...process.env };
const assessmentId = "assessment-12345678";
const start = "2026-12-10T18:00:00.000Z";
const end = "2026-12-10T19:00:00.000Z";

function clientEvent(overrides: Partial<MockCalendarEvent> = {}): MockCalendarEvent {
  return {
    id: "client-evt",
    summary: "Scalemaker HR walkthrough - Jordan Lee",
    description: "Assessment ID: assessment-12345678\nAreas: Foundation and Leadership\n60-minute walkthrough",
    start,
    end,
    status: "confirmed",
    attendees: ["jordan@example.com"],
    visibility: "default",
    sendUpdates: "all",
    ...overrides,
  };
}

async function bookedConsult(prepEventId: string | null) {
  const store = getConsultStore();
  await store.markPaid({
    assessmentId,
    email: "jordan@example.com",
    customerName: "Jordan Lee",
    stripeSessionId: "cs_prep_sync",
    selectedAreas: ["foundation", "leadership"],
    amountCents: 24900,
  });
  await store.saveIntake(assessmentId, sampleIntake());
  await store.bookConsult({
    assessmentId,
    bookingStart: start,
    bookingEventId: "client-evt",
    prepEventId,
  });
}

describe("consult prep calendar sync", () => {
  afterEach(() => {
    process.env = { ...original };
    resetConsultStoreForTests();
    resetMockGoogleCalendarForTests();
  });

  it("creates a private prep event with no guests and a plan-doc description", async () => {
    process.env.GOOGLE_CALENDAR_MOCK = "1";
    const created = await createPrepCalendarEvent({
      start,
      end,
      summary: "Prep: Jordan Lee (Foundation and Leadership)",
      description:
        "Plan draft (internal): https://docs.google.com/document/d/doc123/edit\nAssessment ID: assessment-12345678\nClient plan PDFs will be added to this event.",
      assessmentId,
    });
    const event = readMockGoogleCalendarEvent(created.id);
    assert.ok(event);
    assert.equal(event.visibility, "private");
    assert.deepEqual(event.attendees, []);
    assert.equal(event.sendUpdates, "none");
    assert.equal(event.extendedProperties?.private?.consultId, assessmentId);
    assert.equal(event.extendedProperties?.private?.assessmentId, assessmentId);
    assert.match(event.description, /docs\.google\.com\/document/);
    assert.match(event.description, /Client plan PDFs will be added/);
    assert.equal(event.summary, "Prep: Jordan Lee (Foundation and Leadership)");
  });

  it("creates the prep event on reconcile when booking did not store one", async () => {
    process.env.CONSULT_STORE = "memory";
    process.env.GOOGLE_CALENDAR_MOCK = "1";
    await bookedConsult(null);
    seedMockGoogleCalendarEvent(clientEvent());

    const result = await reconcileConsultPrepEvents();
    assert.equal(result.created, 1);
    const saved = await getConsultStore().getByAssessmentId(assessmentId);
    assert.equal(saved?.prepEventId, `mock-prep-${assessmentId}`);
    const prep = readMockGoogleCalendarEvent(saved?.prepEventId ?? "");
    assert.equal(prep?.visibility, "private");
    assert.deepEqual(prep?.attendees, []);
    assert.match(prep?.description ?? "", /Client plan PDFs will be added/);
    assert.equal(prep?.description.includes("docs.google.com"), false);
  });

  it("moves the prep event when the client event is rescheduled", async () => {
    process.env.CONSULT_STORE = "memory";
    process.env.GOOGLE_CALENDAR_MOCK = "1";
    await bookedConsult("prep-evt");
    const movedStart = "2026-12-11T18:00:00.000Z";
    const movedEnd = "2026-12-11T19:00:00.000Z";
    seedMockGoogleCalendarEvent(clientEvent({ start: movedStart, end: movedEnd }));
    seedMockGoogleCalendarEvent({
      ...clientEvent(),
      id: "prep-evt",
      summary: "Prep: Jordan Lee (Foundation and Leadership)",
      attendees: [],
      visibility: "private",
      sendUpdates: "none",
      extendedProperties: { private: { consultId: assessmentId, assessmentId } },
    });

    const result = await reconcileConsultPrepEvents();
    assert.equal(result.moved, 1);
    assert.equal(result.deleted, 0);
    const prep = readMockGoogleCalendarEvent("prep-evt");
    assert.equal(prep?.start, movedStart);
    assert.equal(prep?.end, movedEnd);
    const saved = await getConsultStore().getByAssessmentId(assessmentId);
    assert.equal(saved?.bookingStart, movedStart);
    assert.equal(saved?.prepEventId, "prep-evt");
  });

  it("deletes the prep event when the client event is canceled", async () => {
    process.env.CONSULT_STORE = "memory";
    process.env.GOOGLE_CALENDAR_MOCK = "1";
    await bookedConsult("prep-evt");
    seedMockGoogleCalendarEvent(clientEvent({ status: "cancelled" }));
    seedMockGoogleCalendarEvent({
      ...clientEvent(),
      id: "prep-evt",
      attendees: [],
      visibility: "private",
      sendUpdates: "none",
    });

    const result = await reconcileConsultPrepEvents();
    assert.equal(result.deleted, 1);
    assert.equal(readMockGoogleCalendarEvent("prep-evt"), undefined);
    const saved = await getConsultStore().getByAssessmentId(assessmentId);
    assert.equal(saved?.prepEventId, null);
    assert.equal(saved?.bookingEventId, "client-evt");
  });

  it("strips an internal plan-doc link from the client event description", async () => {
    process.env.CONSULT_STORE = "memory";
    process.env.GOOGLE_CALENDAR_MOCK = "1";
    await bookedConsult("prep-evt");
    seedMockGoogleCalendarEvent(
      clientEvent({
        description:
          "Assessment ID: assessment-12345678\nPlan draft (internal): https://docs.google.com/document/d/secret/edit",
      })
    );
    seedMockGoogleCalendarEvent({
      ...clientEvent(),
      id: "prep-evt",
      attendees: [],
      visibility: "private",
      sendUpdates: "none",
    });

    const result = await reconcileConsultPrepEvents();
    assert.equal(result.stripped, 1);
    const client = readMockGoogleCalendarEvent("client-evt");
    assert.equal(client?.description.includes("docs.google.com"), false);
    assert.equal(client?.description.includes("Plan draft"), false);
    assert.match(client?.description ?? "", /Assessment ID/);
  });

  it("still sends Plan draft complete and does not send the booking-time plan draft", async () => {
    process.env.CONSULT_STORE = "memory";
    process.env.GOOGLE_CALENDAR_MOCK = "1";
    process.env.RESEND_API_KEY = "test-resend-key";
    const subjects: string[] = [];
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input).includes("api.resend.com")) {
        const body = JSON.parse(String(init?.body ?? "{}")) as { subject?: string };
        if (body.subject) subjects.push(body.subject);
        return new Response("{}", { status: 200 });
      }
      return originalFetch(input, init);
    }) as typeof fetch;

    const record = {
      assessmentId,
      email: "jordan@example.com",
      customerName: "Jordan Lee",
      stripeSessionId: "cs_prep_sync",
      paidAt: start,
      bookingClickedAt: null,
      bookedAt: start,
      bookingStart: start,
      bookingEventId: "client-evt",
      prepEventId: "prep-evt",
      intake: sampleIntake({ website: "", noWebsite: true }),
      intakeCompleteAt: start,
      intakeResumeToken: null,
      intakeReminder72hSentAt: null,
      intakeReminder24hSentAt: null,
      planGoogleDocId: "doc123",
      websiteUnreadableUrl: null,
      websiteUnreadableReason: null,
      selectedAreas: ["foundation", "leadership"],
      amountCents: 24900,
      createdAt: start,
      updatedAt: start,
    };

    try {
      await runIntakeNotifyAndDraft({
        record,
        answers: sampleIntake({ website: "", noWebsite: true }),
        draftBundle: { draft: "Days 1-30\nWork.", note: "A plan draft was written for Stacey." },
        skipPlanDocSync: true,
        planDocUrl: "https://docs.google.com/document/d/doc123/edit",
      });
      assert.deepEqual(subjects, [`[${assessmentId}] Business profile: Jordan Lee`]);

      subjects.length = 0;
      await runIntakeNotifyAndDraft({
        record,
        answers: sampleIntake({ website: "", noWebsite: true, legalName: "Jordan Lee" }),
        draftBundle: { draft: "Days 1-30\nWork.", note: "A plan draft was written for Stacey." },
        planDraftStage: "complete",
        skipPlanDocSync: true,
        planDocUrl: "https://docs.google.com/document/d/doc123/edit",
      });
      assert.deepEqual(subjects, [
        "Plan draft complete assessment-12345678 Jordan Lee",
        `[${assessmentId}] Business profile: Jordan Lee`,
      ]);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
