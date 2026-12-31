import { NextRequest, NextResponse } from "next/server";
import { parseCheckoutRequest, consultSessionCreatorForTests } from "@/lib/consult-checkout";
import { readCheckoutBody, runHostedAwareCheckout } from "@/lib/consultant-host-checkout";
import { parseHostDiscountChoice } from "@/lib/consultant-host-discount";
import { finishComplimentaryHostedCheckout } from "@/lib/consultant-host-finish-complimentary";
import { isConsultantHostRequest } from "@/lib/consultant-host-session";
import { getConsultStore } from "@/lib/consult-store";
import { getStripe } from "@/lib/stripe-client";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  if (!isConsultantHostRequest(request)) {
    return NextResponse.json({ ok: false, error: "Hosted session required." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Checkout details are missing." }, { status: 400 });
  }

  const parsed = parseCheckoutRequest(body);
  if (!parsed.ok) {
    return NextResponse.json({ ok: false, error: parsed.error }, { status: 400 });
  }

  const discount = parseHostDiscountChoice(readCheckoutBody(body).hostDiscount);
  if (!("mode" in discount) || discount.mode !== "complimentary") {
    return NextResponse.json(
      { ok: false, error: "Choose Complimentary to finish without payment." },
      { status: 400 }
    );
  }

  const store = getConsultStore();
  const existing = await store.getByAssessmentId(parsed.assessmentId);
  if (existing?.paidAt) {
    return NextResponse.json({ ok: true, alreadyPaid: true, next: `/assessment/consult/success?assessmentId=${encodeURIComponent(parsed.assessmentId)}` });
  }

  const testCreator = consultSessionCreatorForTests();
  if (!testCreator && !process.env.STRIPE_SECRET_KEY?.trim()) {
    return NextResponse.json(
      { ok: false, error: "Checkout is not available yet." },
      { status: 503 }
    );
  }

  const stripe = testCreator ? null : getStripe();
  const checkout = await runHostedAwareCheckout(parsed, readCheckoutBody(body), {
    store,
    origin: request.nextUrl.origin,
    createSession:
      testCreator ??
      ((params, options) => stripe!.checkout.sessions.create(params, options)),
    expireSession: async (sessionId) => {
      if (testCreator) return;
      await stripe!.checkout.sessions.expire(sessionId);
    },
    hostedSession: true,
    stripePromoWriter: testCreator
      ? {
          createCoupon: async () => ({ id: "coupon_test_comp" }),
          createPromotionCode: async () => ({ id: "promo_test_comp" }),
        }
      : {
          createCoupon: (params) => stripe!.coupons.create(params),
          createPromotionCode: (params) => stripe!.promotionCodes.create(params),
        },
  });

  if (!checkout.ok) {
    return NextResponse.json(
      { ok: false, error: checkout.error, code: checkout.code },
      { status: checkout.status }
    );
  }

  const finished = await finishComplimentaryHostedCheckout({
    store,
    assessmentId: parsed.assessmentId,
    sessionId: checkout.sessionId,
    email: parsed.email,
    name: parsed.name,
    quote: parsed.quote,
  });

  if (!finished.ok) {
    return NextResponse.json({ ok: false, error: finished.error }, { status: 502 });
  }

  return NextResponse.json({ ok: true, next: finished.next });
}