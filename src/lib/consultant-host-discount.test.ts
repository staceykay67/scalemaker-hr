import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseHostDiscountChoice } from "@/lib/consultant-host-discount";
import {
  createHostedSessionPromotionCode,
  isStripePermissionError,
} from "@/lib/consultant-host-discount-stripe";

describe("consultant host discount", () => {
  it("parses full, percent, and complimentary choices", () => {
    assert.deepEqual(parseHostDiscountChoice(null), { mode: "full" });
    assert.deepEqual(parseHostDiscountChoice({ mode: "percent", percentOff: 25 }), {
      mode: "percent",
      percentOff: 25,
    });
    assert.deepEqual(parseHostDiscountChoice({ mode: "complimentary" }), { mode: "complimentary" });
    const bad = parseHostDiscountChoice({ mode: "percent", percentOff: 0 });
    assert.equal("ok" in bad && bad.ok === false, true);
  });

  it("creates a one-time coupon and promotion code", async () => {
    const calls: string[] = [];
    const result = await createHostedSessionPromotionCode({
      assessmentId: "assessment-12345678",
      choice: { mode: "percent", percentOff: 50 },
      nowSec: 1_700_000_000,
      writer: {
        createCoupon: async (params) => {
          calls.push("coupon");
          assert.equal(params.percent_off, 50);
          assert.equal(params.duration, "once");
          return { id: "coupon_test" };
        },
        createPromotionCode: async (params) => {
          calls.push("promo");
          assert.equal(params.promotion?.coupon, "coupon_test");
          assert.equal(params.metadata?.hostedSession, "true");
          return { id: "promo_test" };
        },
      },
    });
    assert.deepEqual(calls, ["coupon", "promo"]);
    assert.equal(result?.promotionCodeId, "promo_test");
  });

  it("detects Stripe permission errors", () => {
    assert.equal(isStripePermissionError({ statusCode: 403 }), true);
    assert.equal(isStripePermissionError({ code: "permission_error" }), true);
    assert.equal(isStripePermissionError(new Error("not allowed")), false);
  });
});