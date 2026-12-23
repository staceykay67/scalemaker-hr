import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CONSULT_PRODUCT } from "@/lib/consult-copy";
import { fulfillConsultCheckoutEvent } from "@/lib/consult-fulfillment";
import { MemoryConsultStore } from "@/lib/consult-store";

const assessmentId = "assessment-12345678";

function checkoutEvent(input: {
  type: string;
  sessionId: string;
  paymentStatus: string;
  amountTotal?: number;
  amountDiscount?: number;
}) {
  return {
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
        client_reference_id: assessmentId,
        customer_email: "jordan@example.com",
        metadata: {
          assessmentId,
          email: "jordan@example.com",
          customerName: "Jordan Lee",
          product: CONSULT_PRODUCT,
          areas: "foundation,leadership",
        },
      },
    },
  };
}

describe("fulfillConsultCheckoutEvent", () => {
  it("marks a full-price session paid with the Stripe amount_total", async () => {
    const store = new MemoryConsultStore();
    await store.upsertPending({
      assessmentId,
      email: "jordan@example.com",
      customerName: "Jordan Lee",
      stripeSessionId: "cs_full",
      selectedAreas: ["foundation", "leadership"],
      amountCents: 24900,
    });

    const result = await fulfillConsultCheckoutEvent(
      store,
      checkoutEvent({
        type: "checkout.session.completed",
        sessionId: "cs_full",
        paymentStatus: "paid",
        amountTotal: 24900,
      })
    );

    assert.equal(result.paid, true);
    assert.equal(result.alreadyPaid, false);
    const row = await store.getBySessionId("cs_full");
    assert.ok(row?.paidAt);
    assert.equal(row.amountCents, 24900);
  });

  it("marks a 100% promotion session paid when payment_status is no_payment_required", async () => {
    const store = new MemoryConsultStore();
    const result = await fulfillConsultCheckoutEvent(
      store,
      checkoutEvent({
        type: "checkout.session.completed",
        sessionId: "cs_comp",
        paymentStatus: "no_payment_required",
        amountTotal: 0,
        amountDiscount: 24900,
      })
    );

    assert.equal(result.paid, true);
    const row = await store.getBySessionId("cs_comp");
    assert.equal(row?.amountCents, 0);
  });

  it("does not change paid_at when the same session is fulfilled twice", async () => {
    const store = new MemoryConsultStore();
    const event = checkoutEvent({
      type: "checkout.session.completed",
      sessionId: "cs_dup",
      paymentStatus: "paid",
      amountTotal: 24900,
    });
    const first = await fulfillConsultCheckoutEvent(store, event);
    const second = await fulfillConsultCheckoutEvent(store, event);
    assert.equal(first.alreadyPaid, false);
    assert.equal(second.alreadyPaid, true);
    const row = await store.getBySessionId("cs_dup");
    assert.equal(row?.assessmentId, assessmentId);
    assert.ok(row?.paidAt);
  });
});