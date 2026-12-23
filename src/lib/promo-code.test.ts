import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { promoCodeCheckoutNote, sanitizePromoCode } from "@/lib/promo-code";

describe("promo code", () => {
  it("normalizes to uppercase, trims, and allows safe characters up to 40", () => {
    assert.equal(sanitizePromoCode("  smith50  "), "SMITH50");
    assert.equal(sanitizePromoCode("beta_2024-TEST"), "BETA_2024-TEST");
    assert.equal(sanitizePromoCode("a".repeat(40)), "A".repeat(40));
    assert.equal(sanitizePromoCode("a".repeat(41)), null);
    assert.equal(sanitizePromoCode("bad code"), null);
    assert.equal(sanitizePromoCode("hack<script>"), null);
    assert.equal(sanitizePromoCode(""), null);
  });

  it("builds the checkout note without em or en dashes", () => {
    assert.equal(promoCodeCheckoutNote("SMITH50"), "Code SMITH50 will be applied at checkout.");
    assert.equal(/[—–]/.test(promoCodeCheckoutNote("SMITH50")), false);
  });
});