import {
  createConsultCheckoutSession,
  type CheckoutRequest,
} from "@/lib/consult-checkout";
import { resolveCheckoutPromo } from "@/lib/consult-checkout-promo";
import { parseHostDiscountChoice, type HostDiscountChoice } from "@/lib/consultant-host-discount";
import {
  CONSULTANT_HOST_STRIPE_PERMISSION_ERROR,
  createHostedSessionPromotionCode,
  isStripePermissionError,
  type StripePromoWriter,
} from "@/lib/consultant-host-discount-stripe";
import { expireOpenCheckoutForAssessment, type SessionExpirer } from "@/lib/consultant-host-expire-checkout";
import type { ConsultStore } from "@/lib/consult-store";
import type Stripe from "stripe";

export type HostedCheckoutDeps = {
  store: ConsultStore;
  origin: string;
  createSession: (
    params: Stripe.Checkout.SessionCreateParams,
    options?: Stripe.RequestOptions
  ) => Promise<{ id: string; url: string | null }>;
  expireSession: SessionExpirer;
  promoLookup?: (code: string) => Promise<{ id: string } | null>;
  stripePromoWriter?: StripePromoWriter;
  hostedSession: boolean;
};

export type HostedCheckoutResult =
  | { ok: true; url: string; sessionId: string; discount: HostDiscountChoice; promoCode: string | null }
  | { ok: false; error: string; status: number; code?: string };

export async function runHostedAwareCheckout(
  parsed: CheckoutRequest,
  body: Record<string, unknown>,
  deps: HostedCheckoutDeps
): Promise<HostedCheckoutResult> {
  if (!parsed.ok) {
    return { ok: false, error: parsed.error, status: 400 };
  }

  const existing = await deps.store.getByAssessmentId(parsed.assessmentId);
  if (existing?.paidAt) {
    return { ok: false, error: "This assessment is already paid.", status: 409, code: "already_paid" };
  }

  const discountParsed = parseHostDiscountChoice(
    deps.hostedSession ? body.hostDiscount : undefined
  );
  if ("ok" in discountParsed && discountParsed.ok === false) {
    return { ok: false, error: discountParsed.error, status: 400 };
  }
  const hostDiscount: HostDiscountChoice =
    "mode" in discountParsed ? discountParsed : { mode: "full" };

  let promotionCodeId: string | null = null;
  let promoCodeLabel: string | null = null;

  if (deps.hostedSession && hostDiscount.mode !== "full") {
    if (!deps.stripePromoWriter) {
      return {
        ok: false,
        error: CONSULTANT_HOST_STRIPE_PERMISSION_ERROR,
        status: 503,
        code: "stripe_promo_permissions",
      };
    }
    try {
      const created = await createHostedSessionPromotionCode({
        writer: deps.stripePromoWriter,
        assessmentId: parsed.assessmentId,
        choice: hostDiscount,
      });
      promotionCodeId = created?.promotionCodeId ?? null;
      promoCodeLabel = created?.code ?? null;
    } catch (error) {
      if (isStripePermissionError(error)) {
        return {
          ok: false,
          error: CONSULTANT_HOST_STRIPE_PERMISSION_ERROR,
          status: 502,
          code: "stripe_promo_permissions",
        };
      }
      console.info("Hosted promotion creation failed.");
      console.info(error instanceof Error ? error.name : "Error");
      return {
        ok: false,
        error: "We could not apply that discount. Try again or use full price.",
        status: 502,
      };
    }
  } else if (!deps.hostedSession) {
    const stripeConfigured = Boolean(process.env.STRIPE_SECRET_KEY?.trim());
    const promo = await resolveCheckoutPromo({
      rawCode: parsed.promoCode,
      stripeConfigured,
      lookup: deps.promoLookup,
    });
    if (promo.mode === "discount") {
      promotionCodeId = promo.promotionCodeId;
      promoCodeLabel = promo.code;
    }
  }

  await expireOpenCheckoutForAssessment({
    store: deps.store,
    assessmentId: parsed.assessmentId,
    expireSession: deps.expireSession,
  });

  try {
    const created = await createConsultCheckoutSession({
      createSession: deps.createSession,
      store: deps.store,
      origin: deps.origin,
      quote: parsed.quote,
      assessmentId: parsed.assessmentId,
      email: parsed.email,
      name: parsed.name,
      multi: parsed.multi,
      promotionCodeId,
      promoCodeLabel,
      hostedSession: deps.hostedSession,
    });
    return {
      ok: true,
      url: created.url,
      sessionId: created.sessionId,
      discount: hostDiscount,
      promoCode: promoCodeLabel,
    };
  } catch {
    return {
      ok: false,
      error: "We couldn't start checkout. Please try again.",
      status: 502,
    };
  }
}

export function readCheckoutBody(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== "object") return {};
  return raw as Record<string, unknown>;
}