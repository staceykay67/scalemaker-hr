import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { NextRequest } from "next/server";
import Stripe from "stripe";
import { POST } from "@/app/api/stripe/webhook/route";
import { getConsultStore, resetConsultStoreForTests } from "@/lib/consult-store";
import { resetStripeForTests } from "@/lib/stripe-client";

const originalEnv = { ...process.env };
const originalFetch = globalThis.fetch;
const secret = "whsec_test_secret";
const stripe = new Stripe("sk_test_123");

function eventPayload(input: {
  id: string;
  type: string;
  sessionId: string;
  paymentStatus: string;
  assessmentId?: string;
  amountTotal?: number;
  amountDiscount?: number;
}) {
  return JSON.stringify({
    id: input.id,
    object: "event",
    type: input.type,
    data: {
      object: {
        id: input.sessionId,
        object: "checkout.session",
        mode: "payment",
        payment_status: input.paymentStatus,
        amount_total: input.amountTotal,
        total_details:
          input.amountDiscount != null ? { amount_discount: input.amountDiscount } : undefined,
        client_reference_id: input.assessmentId ?? "assessment-12345678",
        customer_email: "jordan@example.com",
        customer_details: { email: "jordan@example.com", name: "Jordan Lee" },
        metadata: {
          assessmentId: input.assessmentId ?? "assessment-12345678",
          email: "jordan@example.com",
          customerName: "Jordan Lee",
          product: "plan-b-consult",
          areas: "foundation,leadership",
        },
      },
    },
  });
}

function signedRequest(payload: string, signature = stripe.webhooks.generateTestHeaderString({ payload, secret })) {
  return new NextRequest("http://localhost:43127/api/stripe/webhook", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "stripe-signature": signature,
    },
    body: payload,
  });
}

describe("POST /api/stripe/webhook", () => {
  beforeEach(() => {
    process.env.CONSULT_STORE = "memory";
    delete process.env.DATABASE_URL;
    process.env.STRIPE_SECRET_KEY = "sk_test_123";
    process.env.STRIPE_WEBHOOK_SECRET = secret;
    resetConsultStoreForTests();
    resetStripeForTests();
    globalThis.fetch = (async () => {
      throw new Error("Stripe should be stubbed");
    }) as typeof fetch;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    globalThis.fetch = originalFetch;
    resetStripeForTests();
  });

  it("rejects a missing or invalid signature and does not mark a consult paid", async () => {
    const payload = eventPayload({
      id: "evt_bad",
      type: "checkout.session.completed",
      sessionId: "cs_test_bad",
      paymentStatus: "paid",
    });
    const missing = await POST(
      new NextRequest("http://localhost:43127/api/stripe/webhook", {
        method: "POST",
        body: payload,
      })
    );
    assert.equal(missing.status, 400);

    const invalid = await POST(signedRequest(payload, "t=1,v1=not-a-signature"));
    assert.equal(invalid.status, 400);
    assert.equal(await getConsultStore().getBySessionId("cs_test_bad"), null);
  });

  it("marks the consult paid once when the same paid session is delivered twice", async () => {
    const payload = eventPayload({
      id: "evt_paid",
      type: "checkout.session.completed",
      sessionId: "cs_test_paid",
      paymentStatus: "paid",
    });
    const first = await POST(signedRequest(payload));
    const firstBody = (await first.json()) as { paid?: boolean; alreadyPaid?: boolean };
    assert.equal(first.status, 200);
    assert.equal(firstBody.paid, true);
    assert.equal(firstBody.alreadyPaid, false);

    const paid = await getConsultStore().getBySessionId("cs_test_paid");
    assert.ok(paid?.paidAt);

    const replay = eventPayload({
      id: "evt_paid_replay",
      type: "checkout.session.completed",
      sessionId: "cs_test_paid",
      paymentStatus: "paid",
    });
    const second = await POST(signedRequest(replay));
    const secondBody = (await second.json()) as { alreadyPaid?: boolean };
    assert.equal(second.status, 200);
    assert.equal(secondBody.alreadyPaid, true);
    const again = await getConsultStore().getBySessionId("cs_test_paid");
    assert.equal(again?.paidAt, paid?.paidAt);
  });

  it("fulfills a complimentary checkout when payment_status is no_payment_required", async () => {
    process.env.RESEND_API_KEY = "test-resend-key";
    let clientMails = 0;
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input).includes("api.resend.com")) {
        clientMails += 1;
        return new Response("{}", { status: 200 });
      }
      return originalFetch(input, init);
    }) as typeof fetch;

    try {
      const payload = eventPayload({
        id: "evt_comp",
        type: "checkout.session.completed",
        sessionId: "cs_test_comp",
        paymentStatus: "no_payment_required",
        amountTotal: 0,
        amountDiscount: 24900,
      });
      const response = await POST(signedRequest(payload));
      const body = (await response.json()) as { paid?: boolean; alreadyPaid?: boolean };
      assert.equal(response.status, 200);
      assert.equal(body.paid, true);
      assert.equal(body.alreadyPaid, false);
      const row = await getConsultStore().getBySessionId("cs_test_comp");
      assert.equal(row?.amountCents, 0);
      assert.equal(clientMails, 1);

      const replay = await POST(signedRequest(payload));
      const replayBody = (await replay.json()) as { alreadyPaid?: boolean };
      assert.equal(replayBody.alreadyPaid, true);
      assert.equal(clientMails, 1);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("waits to mark payment when checkout completes before the payment is paid", async () => {
    const payload = eventPayload({
      id: "evt_unpaid",
      type: "checkout.session.completed",
      sessionId: "cs_test_unpaid",
      paymentStatus: "unpaid",
    });
    const response = await POST(signedRequest(payload));
    const body = (await response.json()) as { paid?: boolean; handled?: boolean };
    assert.equal(response.status, 200);
    assert.equal(body.handled, true);
    assert.equal(body.paid, false);
    assert.equal(await getConsultStore().getByAssessmentId("assessment-12345678"), null);

    const succeeded = eventPayload({
      id: "evt_async",
      type: "checkout.session.async_payment_succeeded",
      sessionId: "cs_test_unpaid",
      paymentStatus: "paid",
    });
    const paid = await POST(signedRequest(succeeded));
    assert.equal(paid.status, 200);
    assert.ok((await getConsultStore().getBySessionId("cs_test_unpaid"))?.paidAt);
  });
});
