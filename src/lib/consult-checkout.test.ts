import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import type Stripe from "stripe";
import { CONSULT_INTEGRATION_IDENTIFIER, createConsultCheckoutSession } from "@/lib/consult-checkout";
import { MemoryConsultStore } from "@/lib/consult-store";

describe("consult checkout session", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("creates a payment-mode Checkout Session from env price data and stores it", async () => {
    globalThis.fetch = (async () => {
      throw new Error("Stripe should be stubbed");
    }) as typeof fetch;

    const calls: Array<{
      params: Stripe.Checkout.SessionCreateParams;
      options?: Stripe.RequestOptions;
    }> = [];
    const store = new MemoryConsultStore();
    const created = await createConsultCheckoutSession({
      createSession: async (params, options) => {
        calls.push({ params, options });
        return { id: "cs_test_consult", url: "https://checkout.stripe.com/c/pay/cs_test_consult" };
      },
      store,
      origin: "http://localhost:43127",
      priceId: "price_test_consult",
      assessmentId: "assessment-12345678",
      email: "jordan@example.com",
      name: "Jordan Lee",
    });

    assert.equal(created.sessionId, "cs_test_consult");
    assert.equal(calls.length, 1);
    const params = calls[0].params;
    assert.equal(params.mode, "payment");
    assert.equal(params.client_reference_id, "assessment-12345678");
    assert.equal(params.customer_email, "jordan@example.com");
    assert.equal(params.metadata?.assessmentId, "assessment-12345678");
    assert.equal(params.metadata?.email, "jordan@example.com");
    assert.equal(params.metadata?.product, "plan-b-consult");
    assert.deepEqual(params.line_items, [{ price: "price_test_consult", quantity: 1 }]);
    assert.equal(Object.prototype.hasOwnProperty.call(params, "payment_method_types"), false);
    assert.equal(params.integration_identifier, CONSULT_INTEGRATION_IDENTIFIER);
    assert.match(params.success_url ?? "", /\/assessment\/consult\/success\?session_id=\{CHECKOUT_SESSION_ID\}$/);
    assert.equal(calls[0].options?.idempotencyKey, "plan-b-assessment-12345678-jordan@example.com");

    const stored = await store.getByAssessmentId("assessment-12345678");
    assert.equal(stored?.stripeSessionId, "cs_test_consult");
    assert.equal(stored?.paidAt, null);
    assert.equal(stored?.email, "jordan@example.com");
  });
});
