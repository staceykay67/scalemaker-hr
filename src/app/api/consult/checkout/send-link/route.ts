import { NextRequest, NextResponse } from "next/server";
import {
  consultCheckoutLinkClientEmail,
  consultCheckoutLinkCopyEmail,
  CONSULT_CHECKOUT_LINK_FROM,
  CONSULT_CHECKOUT_LINK_REPLY_TO,
} from "@/lib/consultant-host-checkout-email";
import {
  readCheckoutBody,
  runHostedAwareCheckout,
} from "@/lib/consultant-host-checkout";
import { consumeSendLinkRateLimit } from "@/lib/consultant-host-send-rate-limit";
import { isConsultantHostRequest } from "@/lib/consultant-host-session";
import { parseCheckoutRequest, consultSessionCreatorForTests } from "@/lib/consult-checkout";
import { consultBookingPath } from "@/lib/paid-booking";
import { getConsultStore } from "@/lib/consult-store";
import { sendResendEmail, type ResendMessage } from "@/lib/resend";
import { getStripe } from "@/lib/stripe-client";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

let resendSenderForTests: ((message: ResendMessage) => Promise<{ ok: boolean }>) | null =
  null;

export function setConsultSendLinkResendForTests(
  sender: ((message: ResendMessage) => Promise<{ ok: boolean }>) | null
) {
  resendSenderForTests = sender;
}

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

  const rate = consumeSendLinkRateLimit(parsed.assessmentId, request.headers);
  if (rate.limited) {
    return NextResponse.json(
      { ok: false, error: "Too many link requests. Wait a moment and try again." },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      }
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
    return NextResponse.json({ ok: true, alreadyPaid: true, next });
  }

  const testCreator = consultSessionCreatorForTests();
  if (!testCreator && !process.env.STRIPE_SECRET_KEY?.trim()) {
    return NextResponse.json(
      { ok: false, error: "Checkout is not available yet." },
      { status: 503 }
    );
  }

  const stripe = testCreator ? null : getStripe();
  const bodyRecord = readCheckoutBody(body);
  const result = await runHostedAwareCheckout(parsed, bodyRecord, {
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

  const quote = parsed.quote;
  const emailContent = consultCheckoutLinkClientEmail({
    checkoutUrl: result.url,
    customerName: parsed.name,
    quote,
    discount: result.discount,
  });

  const send = resendSenderForTests ?? sendResendEmail;
  const clientSend = await send({
    from: CONSULT_CHECKOUT_LINK_FROM,
    to: [parsed.email],
    replyTo: CONSULT_CHECKOUT_LINK_REPLY_TO,
    subject: emailContent.subject,
    html: emailContent.html,
    text: emailContent.text,
  });

  const resendSkipped = "skipped" in clientSend && clientSend.skipped === "missing-key";
  if (!clientSend.ok && !resendSkipped) {
    return NextResponse.json(
      { ok: false, error: "We created checkout but could not send the email. Try again." },
      { status: 502 }
    );
  }

  const copyTo = process.env.CONSULTANT_LINK_COPY_TO?.trim();
  if (copyTo) {
    const copyContent = consultCheckoutLinkCopyEmail({
      checkoutUrl: result.url,
      clientEmail: parsed.email,
      assessmentId: parsed.assessmentId,
      discount: result.discount,
    });
    await send({
      from: CONSULT_CHECKOUT_LINK_FROM,
      to: [copyTo],
      replyTo: CONSULT_CHECKOUT_LINK_REPLY_TO,
      subject: copyContent.subject,
      html: copyContent.html,
      text: copyContent.text,
    });
  }

  return NextResponse.json({
    ok: true,
    sentTo: parsed.email,
    url: result.url,
  });
}