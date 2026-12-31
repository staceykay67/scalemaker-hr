import type Stripe from "stripe";
import { CONSULT_PRODUCT } from "@/lib/consult-copy";
import { fulfillConsultCheckoutEvent } from "@/lib/consult-fulfillment";
import type { ConsultStore } from "@/lib/consult-store";
import { consultBookingPath } from "@/lib/paid-booking";
import type { PlanQuote } from "@/lib/plan-pricing";

export function buildComplimentaryFulfillmentSession(input: {
  sessionId: string;
  assessmentId: string;
  email: string;
  name: string;
  quote: PlanQuote;
  listAmountCents: number;
}): Stripe.Checkout.Session {
  return {
    id: input.sessionId,
    object: "checkout.session",
    mode: "payment",
    payment_status: "no_payment_required",
    amount_total: 0,
    total_details: { amount_discount: input.listAmountCents },
    customer_email: input.email,
    client_reference_id: input.assessmentId,
    metadata: {
      assessmentId: input.assessmentId,
      email: input.email,
      customerName: input.name,
      product: CONSULT_PRODUCT,
      areas: input.quote.areas.join(","),
      amountCents: String(input.listAmountCents),
      callMinutes: String(input.quote.callMinutes),
      hostedSession: "true",
    },
  } as unknown as Stripe.Checkout.Session;
}

export async function finishComplimentaryHostedCheckout(input: {
  store: ConsultStore;
  assessmentId: string;
  sessionId: string;
  email: string;
  name: string;
  quote: PlanQuote;
}): Promise<{ ok: true; next: string } | { ok: false; error: string }> {
  const session = buildComplimentaryFulfillmentSession({
    sessionId: input.sessionId,
    assessmentId: input.assessmentId,
    email: input.email,
    name: input.name,
    quote: input.quote,
    listAmountCents: input.quote.amountCents,
  });
  const result = await fulfillConsultCheckoutEvent(input.store, {
    type: "checkout.session.completed",
    data: { object: session },
  });
  if (!result.paid) {
    return { ok: false, error: "We could not complete this complimentary order. Try again." };
  }
  const bookPath = consultBookingPath({
    sessionId: input.sessionId,
    assessmentId: input.assessmentId,
  });
  const next =
    bookPath ??
    `/assessment/consult/success?session_id=${encodeURIComponent(input.sessionId)}`;
  return { ok: true, next };
}