import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { MemoryConsultStore } from "@/lib/consult-store";
import { sendClientPlanConfirmation, sendPlanDraftToStacey } from "@/lib/plan-mail";
import { CONTACT_EMAIL } from "@/lib/site-contact";

const original = { ...process.env };

describe("plan email routing", () => {
  afterEach(() => {
    process.env = { ...original };
  });

  it("sends the draft only to Stacey and the confirmation only to the client", async () => {
    process.env.RESEND_API_KEY = "test-key";
    process.env.BOOKING_URL_120 = "https://example.com/onetwenty";
    const sent: Array<{ to: string[]; subject: string; text: string }> = [];
    const fetchImpl = (async (_url: string | URL, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as { to: string[]; subject: string; text: string };
      sent.push(body);
      return new Response("{}", { status: 200 });
    }) as typeof fetch;

    const draft = await sendPlanDraftToStacey(
      {
        assessmentId: "assessment-12345678",
        customerEmail: "jordan@example.com",
        draft: "Draft for Stacey",
      },
      fetchImpl
    );
    assert.deepEqual(draft.to, [CONTACT_EMAIL]);
    assert.equal(sent[0].to.includes("jordan@example.com"), false);
    assert.match(sent[0].text, /Do not forward this draft to the client/);

    const store = new MemoryConsultStore();
    const paid = await store.markPaid({
      assessmentId: "assessment-12345678",
      email: "jordan@example.com",
      customerName: "Jordan Lee",
      stripeSessionId: "cs_test_mail",
      selectedAreas: ["foundation", "leadership", "hiring", "performance"],
      amountCents: 44900,
    });
    const confirmation = await sendClientPlanConfirmation(paid.record, fetchImpl);
    assert.equal(confirmation.ok, true);
    assert.deepEqual(sent[1].to, ["jordan@example.com"]);
    assert.equal(sent[1].to.includes(CONTACT_EMAIL), false);
    assert.match(sent[1].text, /including a 120-minute walkthrough call/);
    assert.match(sent[1].text, /https:\/\/example.com\/onetwenty/);
    assert.match(sent[1].text, /The amount you pay is credited toward future HR services with Scalemaker HR, including Fractional HR, if you continue working with us\./);
    assert.equal(sent[1].text.includes("30 days"), false);
    assert.match(sent[1].text, /Full refund or reschedule up to 24 hours before your call/);
    assert.equal(sent[1].text.includes(BOOKING_FALLBACK()), false);
  });
});

function BOOKING_FALLBACK() {
  return "calendar.app.google";
}
