import { randomBytes } from "node:crypto";
import type Stripe from "stripe";

export type HostDiscountChoice =
  | { mode: "full" }
  | { mode: "percent"; percentOff: number }
  | { mode: "complimentary" };

const HOSTED_COUPON_TTL_SECONDS = 60 * 60 * 24 * 7;

export function parseHostDiscountChoice(raw: unknown): HostDiscountChoice | { ok: false; error: string } {
  if (raw === null || raw === undefined || raw === "") {
    return { mode: "full" };
  }
  if (typeof raw === "object" && raw !== null) {
    const source = raw as Record<string, unknown>;
    const mode = source.mode;
    if (mode === "full") return { mode: "full" };
    if (mode === "complimentary") return { mode: "complimentary" };
    if (mode === "percent") {
      const percent = readPercent(source.percentOff ?? source.percent);
      if (percent === null) {
        return { ok: false, error: "Enter a discount between 1% and 99%." };
      }
      return { mode: "percent", percentOff: percent };
    }
  }
  if (typeof raw === "string") {
    if (raw === "full") return { mode: "full" };
    if (raw === "complimentary") return { mode: "complimentary" };
    const percent = readPercent(raw);
    if (percent !== null) return { mode: "percent", percentOff: percent };
  }
  return { ok: false, error: "Choose a valid checkout discount." };
}

function readPercent(value: unknown): number | null {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n) || !Number.isInteger(n) || n < 1 || n > 99) return null;
  return n;
}

export function hostDiscountLabel(choice: HostDiscountChoice): string {
  if (choice.mode === "full") return "Full price";
  if (choice.mode === "complimentary") return "Complimentary";
  return `${choice.percentOff}% off`;
}

export type StripePromoWriter = {
  createCoupon: (
    params: Stripe.CouponCreateParams
  ) => Promise<{ id: string }>;
  createPromotionCode: (
    params: Stripe.PromotionCodeCreateParams
  ) => Promise<{ id: string }>;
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
    name: `Hosted session ${input.assessmentId}`,
    metadata: {
      hostedSession: "true",
      assessmentId: input.assessmentId,
    },
  });

  const promotion = await input.writer.createPromotionCode({
    coupon: coupon.id,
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