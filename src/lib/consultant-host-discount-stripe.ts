import { randomBytes } from "node:crypto";
import type Stripe from "stripe";
import type { HostDiscountChoice } from "@/lib/consultant-host-discount";

const HOSTED_COUPON_TTL_SECONDS = 60 * 60 * 24 * 7;

/** Stripe API limits for objects created in this flow (see Stripe API reference). */
export const STRIPE_COUPON_NAME_MAX_LENGTH = 40;
export const STRIPE_METADATA_KEY_MAX_LENGTH = 40;
export const STRIPE_METADATA_VALUE_MAX_LENGTH = 500;
export const STRIPE_PROMOTION_CODE_MAX_LENGTH = 500;

export function hostedSessionCouponName(choice: HostDiscountChoice): string {
  if (choice.mode === "complimentary") return "Hosted complimentary";
  if (choice.mode === "percent") return `Hosted ${choice.percentOff}% off`;
  return "Hosted session";
}

export type StripePromoWriter = {
  createCoupon: (params: Stripe.CouponCreateParams) => Promise<{ id: string }>;
  createPromotionCode: (params: Stripe.PromotionCodeCreateParams) => Promise<{ id: string }>;
};

export function isStripePermissionError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const statusCode = (error as { statusCode?: number }).statusCode;
  const code = (error as { code?: string }).code;
  const message = (error as { message?: string }).message ?? "";
  if (statusCode === 403) return true;
  if (code === "permission_error") return true;
  return /permission|authorized|insufficient/i.test(message);
}

export const CONSULTANT_HOST_STRIPE_PERMISSION_ERROR =
  "We could not create the hosted-session discount in Stripe. Ask your administrator to add Coupons: Write and Promotion Codes: Write to the Stripe restricted key.";

export async function createHostedSessionPromotionCode(input: {
  writer: StripePromoWriter;
  assessmentId: string;
  choice: HostDiscountChoice;
  nowSec?: number;
}): Promise<{ promotionCodeId: string; code: string } | null> {
  if (input.choice.mode === "full") return null;

  const nowSec = input.nowSec ?? Math.floor(Date.now() / 1000);
  const redeemBy = nowSec + HOSTED_COUPON_TTL_SECONDS;
  const suffix = randomBytes(4).toString("hex").toUpperCase();
  const code = `HOST-${input.assessmentId.slice(-8).toUpperCase()}-${suffix}`;
  const percentOff =
    input.choice.mode === "complimentary" ? 100 : input.choice.percentOff;

  const coupon = await input.writer.createCoupon({
    percent_off: percentOff,
    duration: "once",
    max_redemptions: 1,
    redeem_by: redeemBy,
    name: hostedSessionCouponName(input.choice),
    metadata: {
      hostedSession: "true",
      assessmentId: input.assessmentId,
    },
  });

  const promotion = await input.writer.createPromotionCode({
    promotion: { type: "coupon", coupon: coupon.id },
    code,
    max_redemptions: 1,
    expires_at: redeemBy,
    metadata: {
      hostedSession: "true",
      assessmentId: input.assessmentId,
    },
  });

  return { promotionCodeId: promotion.id, code };
}