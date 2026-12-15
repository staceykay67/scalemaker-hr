import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { sampleIntake } from "@/lib/consult-intake";
import { getConsultStore, resetConsultStoreForTests, type ConsultRecord } from "@/lib/consult-store";
import { regenerateConsultPlanDraft } from "@/lib/regenerate-consult-plan-draft";
import { sendPlanDraftToStacey } from "@/lib/plan-mail";
import { CONTACT_EMAIL } from "@/lib/site-contact";

const original = { ...process.env };
const assessmentId = "assessment-12345678";

async function eligibleRecord(): Promise<ConsultRecord> {
  const store = getConsultStore();
  await store.markPaid({
    assessmentId,
    email: "jordan@example.com",
    customerName: "Jordan Lee",
    stripeSessionId: "cs_test_regen",
    selectedAreas: ["foundation", "leadership"],
    amountCents: 24900,
  });
  await store.saveIntake(assessmentId, sampleIntake(), { markComplete: true });
  const booked = await store.bookConsult({
    assessmentId,
    bookingStart: new Date("2026-12-10T18:00:00.000Z").toISOString(),
    bookingEventId: "evt_regen_1",
    prepEventId: "prep_regen_1",
  });
  assert.ok(booked.record);
  return booked.record;
}

describe("regenerateConsultPlanDraft", () => {
  afterEach(() => {
    process.env = { ...original };
    resetConsultStoreForTests();
  });

  it("runs generate, sync, calendar patch, then email in order", async () => {
    process.env.CONSULT_STORE = "memory";
    const record = await eligibleRecord();
    const order: string[] = [];
    let docSaved = false;

    const result = await regenerateConsultPlanDraft(assessmentId, {
      getRecord: async (id) => {
        const row = await getConsultStore().getByAssessmentId(id);
        if (docSaved && row) {
          return { ...row, planGoogleDocId: "doc_regen_1" };
        }
        return row;
      },
      generateDraft: async () => {
        order.push("generate");
        return { draft: "Week 1: rebuild plan.", note: "A plan draft was written for Stacey." };
      },
      syncDoc: async () => {
        order.push("sync");
        await getConsultStore().savePlanGoogleDocId(assessmentId, "doc_regen_1");
        docSaved = true;
        return { docId: "doc_regen_1", url: "https://docs.google.com/document/d/doc_regen_1/edit" };
      },
      patchCalendar: async (input) => {
        order.push("calendar");
        assert.equal(input.eventId, "prep_regen_1");
        assert.notEqual(input.eventId, record.bookingEventId);
        assert.match(input.docUrl, /doc_regen_1/);
      },
      sendDraft: async (input) => {
        order.push("email");
        assert.equal(input.stage, "complete");
        return { ok: true, to: [CONTACT_EMAIL] };
      },
    });

    assert.deepEqual(order, ["generate", "sync", "calendar", "email"]);
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.match(result.docUrl, /doc_regen_1/);
      assert.equal(result.calendarPatched, true);
      assert.equal(result.emailSent, true);
    }
  });

  it("stops before email when calendar patch fails", async () => {
    process.env.CONSULT_STORE = "memory";
    await eligibleRecord();
    const order: string[] = [];

    const result = await regenerateConsultPlanDraft(assessmentId, {
      generateDraft: async () => {
        order.push("generate");
        return { draft: "Draft text", note: "note" };
      },
      syncDoc: async () => {
        order.push("sync");
        await getConsultStore().savePlanGoogleDocId(assessmentId, "doc_x");
        return { docId: "doc_x", url: "https://docs.google.com/document/d/doc_x/edit" };
      },
      patchCalendar: async () => {
        order.push("calendar");
        throw new Error("Calendar API down");
      },
      sendDraft: async () => {
        order.push("email");
        return { ok: true, to: [CONTACT_EMAIL] };
      },
    });

    assert.deepEqual(order, ["generate", "sync", "calendar"]);
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.equal(result.step, "calendar");
    }
  });

  it("emails only Stacey and never the client address", async () => {
    process.env.CONSULT_STORE = "memory";
    process.env.RESEND_API_KEY = "test-key";
    await eligibleRecord();
    const sentTo: string[][] = [];
    const fetchImpl = (async (_url: string | URL, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as { to: string[] };
      sentTo.push(body.to);
      return new Response("{}", { status: 200 });
    }) as typeof fetch;

    const result = await regenerateConsultPlanDraft(assessmentId, {
      generateDraft: async () => ({ draft: "Internal draft", note: "note" }),
      syncDoc: async () => {
        await getConsultStore().savePlanGoogleDocId(assessmentId, "doc_mail");
        return { docId: "doc_mail", url: "https://docs.google.com/document/d/doc_mail/edit" };
      },
      patchCalendar: async () => {},
      sendDraft: (input) => sendPlanDraftToStacey(input, fetchImpl),
    });

    assert.equal(result.ok, true);
    assert.equal(sentTo.length, 1);
    assert.deepEqual(sentTo[0], [CONTACT_EMAIL]);
    assert.equal(sentTo[0]?.includes("jordan@example.com"), false);
  });
});