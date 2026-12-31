import { NextRequest, NextResponse } from "next/server";
import {
  consultSessionCreatorForTests,
  createConsultCheckoutSession,
  parseCheckoutRequest,
} from "@/lib/consult-checkout";
import {
  promoCodeLookupForTests,
  resolveCheckoutPromo,
} from "@/lib/consult-checkout-promo";
import {
  readCheckoutBody,
  runHostedAwareCheckout,
} from "@/lib/consultant-host-checkout";
import { isConsultantHostRequest } from "@/lib/consultant-host-session";
import { consultBookingPath } from "@/lib/paid-booking";
import { getConsultStore } from "@/lib/consult-store";
import { getStripe } from "@/lib/stripe-client";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: NextRequest) {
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

  const testCreator = consultSessionCreatorForTests();
  if (!testCreator && !process.env.STRIPE_SECRET_KEY?.trim()) {
    return NextResponse.json(
      { ok: false, error: "Checkout is not available yet." },
      { status: 503 }
    );
  }

  const store = getConsultStore();
  const existing = await store.getByAssessmentId(parsed.assessmentId);
  if (existing?.paidAt) {
    const bookPath = consultBookingPath({
      sessionId: existing.stripeSessionId,
      assessmentId: existing.assessmentId,
    });
    const next = existing.bookedAt
      ? `/assessment/consult/success?assessmentId=${encodeURIComponent(parsed.assessmentId)}`
      : bookPath ??
        `/assessment/consult/success?assessmentId=${encodeURIComponent(parsed.assessmentId)}`;
    return NextResponse.json({
      ok: true,
      alreadyPaid: true,
      next,
    });
  }

  const hosted = isConsultantHostRequest(request);
  if (hosted) {
    const stripe = testCreator ? null : getStripe();
    const result = await runHostedAwareCheckout(parsed, readCheckoutBody(body), {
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
        ? undefined
        : {
            createCoupon: (params) => stripe!.coupons.create(params),
            createPromotionCode: (params) => stripe!.promotionCodes.create(params),
          },
    });
    if (!result.ok) {
      return NextResponse.json(
        { ok: false, error: result.error, code: result.code },
        { status: result.status }
      );
    }
    return NextResponse.json({ ok: true, url: result.url });
  }

  try {
    const stripeKey = process.env.STRIPE_SECRET_KEY?.trim();
    const promo = await resolveCheckoutPromo({
      rawCode: parsed.promoCode,
      stripeConfigured: Boolean(stripeKey),
      lookup:
        promoCodeLookupForTests() ??
        (stripeKey
          ? async (code) => {
              const list = await getStripe().promotionCodes.list({
                code,
                active: true,
                limit: 1,
              });
              const item = list.data[0];
              return item ? { id: item.id } : null;
            }
          : undefined),
    });

    const created = await createConsultCheckoutSession({
      createSession:
        testCreator ??
        ((params, options) => getStripe().checkout.sessions.create(params, options)),
      store,
      origin: request.nextUrl.origin,
      quote: parsed.quote,
      assessmentId: parsed.assessmentId,
      email: parsed.email,
      name: parsed.name,
      multi: parsed.multi,
      promotionCodeId: promo.mode === "discount" ? promo.promotionCodeId : null,
      promoCodeLabel: promo.code,
    });
    return NextResponse.json({ ok: true, url: created.url });
  } catch (error) {
    console.info("Consult checkout session was not created.");
    console.info(error instanceof Error ? error.name : "Error");
    return NextResponse.json(
      { ok: false, error: "We couldn't start checkout. Please try again." },
      { status: 502 }
    );
  }
}