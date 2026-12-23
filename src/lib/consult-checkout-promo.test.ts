import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  resolveCheckoutPromo,
  setPromoCodeLookupForTests,
} from "@/lib/consult-checkout-promo";

describe("resolveCheckoutPromo", () => {
  afterEach(() => {
    setPromoCodeLookupForTests(null);
  });

  it("applies a discount when Stripe returns an active promotion code", async () => {
    setPromoCodeLookupForTests(async (code) =>
      code === "SMITH50" ? { id: "promo_test_smith50" } : null
    );
    const resolved = await resolveCheckoutPromo({
      rawCode: "smith50",
      stripeConfigured: true,
    });
    assert.deepEqual(resolved, {
      mode: "discount",
      promotionCodeId: "promo_test_smith50",
      code: "SMITH50",
    });
  });

  it("falls back to manual entry when the code is missing or inactive", async () => {
    setPromoCodeLookupForTests(async () => null);
    const missing = await resolveCheckoutPromo({
      rawCode: "NOPE",
      stripeConfigured: true,
    });
    assert.equal(missing.mode, "manual_entry");
    assert.equal(missing.code, "NOPE");
  });

  it("logs and passes through when Stripe is not configured", async () => {
    const resolved = await resolveCheckoutPromo({
      rawCode: "SMITH50",
      stripeConfigured: false,
    });
    assert.equal(resolved.mode, "manual_entry");
    assert.equal(resolved.code, "SMITH50");
  });
});