import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseHostDiscountChoice } from "@/lib/consultant-host-discount";
import {
  STRIPE_COUPON_NAME_MAX_LENGTH,
  STRIPE_METADATA_KEY_MAX_LENGTH,
  STRIPE_METADATA_VALUE_MAX_LENGTH,
  STRIPE_PROMOTION_CODE_MAX_LENGTH,
  createHostedSessionPromotionCode,
  hostedSessionCouponName,
  isStripePermissionError,
} from "@/lib/consultant-host-discount-stripe";

/** Canonical 36-character assessment id (UUID) used in production. */
const SAMPLE_ASSESSMENT_ID = "a1b2c3d4-e5f6-7890-abcd-ef1234567890";

function assertWithinStripeLimits(params: {
  coupon: Record<string, unknown>;
  promotion: Record<string, unknown>;
  assessmentId: string;
}) {
  const couponName = params.coupon.name;
  assert.equal(typeof couponName, "string");
  assert.ok(
    (couponName as string).length <= STRIPE_COUPON_NAME_MAX_LENGTH,
    `coupon name length ${(couponName as string).length} > ${STRIPE_COUPON_NAME_MAX_LENGTH}`
  );

  for (const [key, value] of Object.entries(params.coupon.metadata ?? {})) {
    assert.ok(key.length <= STRIPE_METADATA_KEY_MAX_LENGTH, `coupon metadata key: ${key}`);
    assert.ok(
      String(value).length <= STRIPE_METADATA_VALUE_MAX_LENGTH,
      `coupon metadata value for ${key}`
    );
  }

  const promoCode = params.promotion.code;
  assert.equal(typeof promoCode, "string");
  assert.ok(
    (promoCode as string).length <= STRIPE_PROMOTION_CODE_MAX_LENGTH,
    `promotion code length ${(promoCode as string).length}`
  );

  for (const [key, value] of Object.entries(params.promotion.metadata ?? {})) {
    assert.ok(key.length <= STRIPE_METADATA_KEY_MAX_LENGTH, `promo metadata key: ${key}`);
    assert.ok(
      String(value).length <= STRIPE_METADATA_VALUE_MAX_LENGTH,
      `promo metadata value for ${key}`
    );
  }

  assert.equal(params.coupon.metadata?.assessmentId, params.assessmentId);
  assert.equal(params.promotion.metadata?.assessmentId, params.assessmentId);
}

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

  it("uses short coupon names that fit Stripe limits for a real UUID assessment id (percent)", async () => {
    assert.equal(SAMPLE_ASSESSMENT_ID.length, 36);
    assert.equal(hostedSessionCouponName({ mode: "percent", percentOff: 25 }), "Hosted 25% off");

    let couponParams: Record<string, unknown> = {};
    let promotionParams: Record<string, unknown> = {};

    await createHostedSessionPromotionCode({
      assessmentId: SAMPLE_ASSESSMENT_ID,
      choice: { mode: "percent", percentOff: 25 },
      nowSec: 1_700_000_000,
      writer: {
        createCoupon: async (params) => {
          couponParams = params as Record<string, unknown>;
          return { id: "coupon_test" };
        },
        createPromotionCode: async (params) => {
          promotionParams = params as Record<string, unknown>;
          return { id: "promo_test" };
        },
      },
    });

    assertWithinStripeLimits({
      coupon: couponParams,
      promotion: promotionParams,
      assessmentId: SAMPLE_ASSESSMENT_ID,
    });
    assert.notEqual(couponParams.name, `Hosted session ${SAMPLE_ASSESSMENT_ID}`);
  });

  it("uses short coupon names that fit Stripe limits for a real UUID assessment id (complimentary)", async () => {
    assert.equal(hostedSessionCouponName({ mode: "complimentary" }), "Hosted complimentary");

    let couponParams: Record<string, unknown> = {};
    let promotionParams: Record<string, unknown> = {};

    const result = await createHostedSessionPromotionCode({
      assessmentId: SAMPLE_ASSESSMENT_ID,
      choice: { mode: "complimentary" },
      nowSec: 1_700_000_000,
      writer: {
        createCoupon: async (params) => {
          couponParams = params as Record<string, unknown>;
          assert.equal(params.percent_off, 100);
          return { id: "coupon_comp" };
        },
        createPromotionCode: async (params) => {
          promotionParams = params as Record<string, unknown>;
          return { id: "promo_comp" };
        },
      },
    });

    assert.ok(result);
    assertWithinStripeLimits({
      coupon: couponParams,
      promotion: promotionParams,
      assessmentId: SAMPLE_ASSESSMENT_ID,
    });
  });

  it("documents that the previous coupon naming pattern exceeded Stripe name limit", () => {
    const legacyName = `Hosted session ${SAMPLE_ASSESSMENT_ID}`;
    assert.ok(legacyName.length > STRIPE_COUPON_NAME_MAX_LENGTH);
  });
});