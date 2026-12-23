import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import type Stripe from "stripe";
import {
  CONSULT_INTEGRATION_IDENTIFIER,
  createConsultCheckoutSession,
  parseCheckoutRequest,
} from "@/lib/consult-checkout";
import { quotePlanAreas } from "@/lib/plan-pricing";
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
    const quoted = quotePlanAreas(["leadership", "foundation"]);
    assert.equal(quoted.ok, true);
    if (!quoted.ok) return;
    const parsed = parseCheckoutRequest({
      assessmentId: "assessment-12345678",
      email: "jordan@example.com",
      name: "Jordan Lee",
      areas: ["leadership", "foundation"],
    });
    assert.equal(parsed.ok && !parsed.multi, true);
    if (!parsed.ok) return;
    const created = await createConsultCheckoutSession({
      createSession: async (params, options) => {
        calls.push({ params, options });
        return { id: "cs_test_consult", url: "https://checkout.stripe.com/c/pay/cs_test_consult" };
      },
      store,
      origin: "http://localhost:43127",
      quote: parsed.quote,
      assessmentId: parsed.assessmentId,
      email: parsed.email,
      name: parsed.name,
      multi: false,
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
    assert.equal(params.metadata?.areas, "foundation,leadership");
    assert.equal(params.metadata?.amountCents, "24900");
    assert.equal(params.metadata?.callMinutes, "60");
    assert.equal(params.line_items?.[0]?.price_data?.unit_amount, 24900);
    assert.equal(params.line_items?.[0]?.price_data?.product_data?.name, "Project Plan Review");
    assert.equal(JSON.stringify(params.line_items).includes("507"), false);
    assert.equal(Object.prototype.hasOwnProperty.call(params, "payment_method_types"), false);
    assert.equal(params.allow_promotion_codes, true);
    assert.equal(params.discounts, undefined);
    assert.equal(params.integration_identifier, CONSULT_INTEGRATION_IDENTIFIER);
    assert.match(params.success_url ?? "", /\/assessment\/consult\/success\?session_id=\{CHECKOUT_SESSION_ID\}$/);
    assert.equal(calls[0].options?.idempotencyKey, "plan-b-assessment-12345678-jordan@example.com-foundation-leadership");

    const stored = await store.getByAssessmentId("assessment-12345678");
    assert.equal(stored?.stripeSessionId, "cs_test_consult");
    assert.equal(stored?.paidAt, null);
    assert.equal(stored?.email, "jordan@example.com");
    assert.deepEqual(stored?.selectedAreas, ["foundation", "leadership"]);
    assert.equal(stored?.amountCents, 24900);
  });

  it("charges $378 as two line items for 3 areas and $449 for 4 areas", async () => {
    const three = quotePlanAreas(["foundation", "leadership", "hiring"]);
    const four = quotePlanAreas(["foundation", "leadership", "hiring", "performance"]);
    assert.equal(three.ok && four.ok, true);
    if (!three.ok || !four.ok) return;
    const seen: Stripe.Checkout.SessionCreateParams[] = [];
    const create = async (params: Stripe.Checkout.SessionCreateParams) => {
      seen.push(params);
      return { id: "cs_test_tier", url: "https://checkout.stripe.com/c/pay/cs_test_tier" };
    };
    await createConsultCheckoutSession({
      createSession: create,
      store: new MemoryConsultStore(),
      origin: "http://localhost:43127",
      quote: three.quote,
      assessmentId: "assessment-12345678",
      email: "jordan@example.com",
      name: "Jordan Lee",
      multi: false,
    });
    await createConsultCheckoutSession({
      createSession: create,
      store: new MemoryConsultStore(),
      origin: "http://localhost:43127",
      quote: four.quote,
      assessmentId: "assessment-87654321",
      email: "jordan@example.com",
      name: "Jordan Lee",
      multi: false,
    });
    const threeAmounts = (seen[0].line_items ?? []).map((item) => item.price_data?.unit_amount);
    const fourAmounts = (seen[1].line_items ?? []).map((item) => item.price_data?.unit_amount);
    assert.deepEqual(threeAmounts, [24900, 12900]);
    assert.equal(threeAmounts.reduce((sum, amount) => (sum ?? 0) + (amount ?? 0), 0), 37800);
    assert.equal(seen[0].metadata?.callMinutes, "90");
    assert.deepEqual(fourAmounts, [44900]);
    assert.equal(seen[1].metadata?.callMinutes, "120");
    assert.equal(JSON.stringify(seen).includes("507"), false);
    assert.equal(seen[1].line_items?.[0]?.price_data?.product_data?.name, "Project Plan Review");
  });

  it("prefills Stripe discounts when a promotion code id is provided", async () => {
    const quoted = quotePlanAreas(["foundation", "leadership"]);
    assert.equal(quoted.ok, true);
    if (!quoted.ok) return;
    const calls: Stripe.Checkout.SessionCreateParams[] = [];
    await createConsultCheckoutSession({
      createSession: async (params) => {
        calls.push(params);
        return { id: "cs_promo", url: "https://checkout.stripe.com/c/pay/cs_promo" };
      },
      store: new MemoryConsultStore(),
      origin: "http://localhost:43127",
      quote: quoted.quote,
      assessmentId: "assessment-12345678",
      email: "jordan@example.com",
      name: "Jordan Lee",
      promotionCodeId: "promo_test_abc",
      promoCodeLabel: "SMITH50",
    });
    assert.deepEqual(calls[0]?.discounts, [{ promotion_code: "promo_test_abc" }]);
    assert.equal(calls[0]?.allow_promotion_codes, undefined);
  });
});
