import type Stripe from "stripe";

/** Checkout sessions that finished without further payment (card or 100% promotion). */
export function isCheckoutPaymentComplete(paymentStatus: string): boolean {
  return paymentStatus === "paid" || paymentStatus === "no_payment_required";
}

export function checkoutSessionAmountTotalCents(session: Pick<Stripe.Checkout.Session, "amount_total">): number | null {
  return typeof session.amount_total === "number" ? session.amount_total : null;
}

export function checkoutSessionAmountDiscountCents(
  session: Pick<Stripe.Checkout.Session, "total_details">
): number | null {
  const discount = session.total_details?.amount_discount;
  return typeof discount === "number" ? discount : null;
}