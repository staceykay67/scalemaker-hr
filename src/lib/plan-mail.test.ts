import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { MemoryConsultStore } from "@/lib/consult-store";
import {
  sendClientPlanConfirmation,
  sendPlanDraftToStacey,
  staceyDraftMessage,
  staceyPlanDraftSubject,
} from "@/lib/plan-mail";
import { sampleIntake } from "@/lib/consult-intake";
import { CONTACT_EMAIL } from "@/lib/site-contact";

const original = { ...process.env };

describe("plan email routing", () => {
  afterEach(() => {
    process.env = { ...original };
  });

  it("sends the draft only to Stacey and the confirmation only to the client", async () => {
    process.env.RESEND_API_KEY = "test-key";
    process.env.GOOGLE_CALENDAR_MOCK = "1";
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
    assert.match(sent[1].text, /\/assessment\/consult\/book\?session_id=/);
    assert.match(sent[1].text, /The amount you paid is credited toward future HR services with Scalemaker HR, including Fractional HR, if you book within 30 days of your walkthrough call\./);
    assert.match(sent[1].text, /Full refund or reschedule up to 24 hours before your call/);
    assert.equal(sent[1].text.includes(BOOKING_FALLBACK()), false);
  });

  it("uses booking vs complete subjects for Dave's Gmail routine", () => {
    assert.equal(
      staceyPlanDraftSubject({ assessmentId: "assessment-12345678", stage: "booking" }),
      "Plan draft assessment-12345678"
    );
    assert.equal(
      staceyPlanDraftSubject({
        assessmentId: "assessment-12345678",
        stage: "complete",
        companyName: "Tester Company LLC",
      }),
      "Plan draft complete assessment-12345678 Tester Company LLC"
    );
    assert.equal(
      staceyPlanDraftSubject({ assessmentId: "assessment-12345678", stage: "complete" }),
      "Plan draft complete assessment-12345678"
    );
    const bookingMsg = staceyDraftMessage({
      assessmentId: "assessment-12345678",
      customerEmail: "jordan@example.com",
      draft: "Body",
      stage: "booking",
    });
    assert.equal(bookingMsg.subject, "Plan draft assessment-12345678");
    const completeMsg = staceyDraftMessage({
      assessmentId: "assessment-12345678",
      customerEmail: "jordan@example.com",
      draft: "Body",
      stage: "complete",
      companyName: "Jordan Lee",
    });
    assert.equal(completeMsg.subject, "Plan draft complete assessment-12345678 Jordan Lee");
  });

  it("adds a Website line on complete emails only when answers are provided", () => {
    const booking = staceyDraftMessage({
      assessmentId: "assessment-12345678",
      customerEmail: "jordan@example.com",
      draft: "Body",
      stage: "booking",
      answers: sampleIntake({ website: "example.com", noWebsite: false }),
    });
    assert.equal(booking.text.includes("Website:"), false);

    const complete = staceyDraftMessage({
      assessmentId: "assessment-12345678",
      customerEmail: "jordan@example.com",
      draft: "Body",
      stage: "complete",
      companyName: "Jordan Lee",
      answers: sampleIntake({ website: "example.com", noWebsite: false }),
    });
    assert.match(complete.text, /Website: example\.com/);
  });

  it("adds the Stacey unreadable flag without changing the complete subject", () => {
    const unreadable = {
      url: "https://midgetwidget.com/",
      reason: "The company website could not be found.",
    };
    const stacey = staceyDraftMessage({
      assessmentId: "assessment-12345678",
      customerEmail: "jordan@example.com",
      draft: "Draft body",
      stage: "complete",
      companyName: "Jordan Lee",
      unreadableWebsite: unreadable,
    });
    assert.equal(stacey.subject, "Plan draft complete assessment-12345678 Jordan Lee");
    assert.match(stacey.text, /⚠ Website could not be read: https:\/\/midgetwidget.com\//);
  });

  it("includes the internal Google Doc link in the Stacey draft email", async () => {
    process.env.RESEND_API_KEY = "test-key";
    const sent: Array<{ text: string }> = [];
    const fetchImpl = (async (_url: string | URL, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as { text: string };
      sent.push(body);
      return new Response("{}", { status: 200 });
    }) as typeof fetch;

    await sendPlanDraftToStacey(
      {
        assessmentId: "assessment-87654321",
        customerEmail: "jordan@example.com",
        draft: "Draft with Doc link",
        planDocUrl: "https://docs.google.com/document/d/mock123/edit",
      },
      fetchImpl
    );
    assert.match(sent[0]?.text ?? "", /Plan draft \(internal\): https:\/\/docs\.google\.com\/document\/d\/mock123\/edit/);
  });
});

function BOOKING_FALLBACK() {
  return "calendar.app.google";
}
