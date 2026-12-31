import type { HostDiscountChoice } from "@/lib/consultant-host-discount";
import { formatPlanPrice, type PlanQuote } from "@/lib/plan-pricing";

export function hostedCheckoutAmountCents(
  quote: PlanQuote,
  discount: HostDiscountChoice
): number {
  if (discount.mode === "complimentary") return 0;
  if (discount.mode === "full") return quote.amountCents;
  return Math.round((quote.amountCents * (100 - discount.percentOff)) / 100);
}

export function isConsultCheckoutEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) && value.trim().length <= 200;
}

export function hostCheckoutClientReady(name: string, email: string): boolean {
  return name.trim().length > 0 && name.trim().length <= 120 && isConsultCheckoutEmail(email);
}

export function hostCheckoutSendSummary(
  clientName: string,
  quote: PlanQuote,
  discount: HostDiscountChoice
): string {
  const name = clientName.trim() || "Your client";
  const list = formatPlanPrice(quote.amountCents);
  const paid = hostedCheckoutAmountCents(quote, discount);
  if (discount.mode === "complimentary") {
    return `${name} will complete a Complimentary order (list price ${list}).`;
  }
  if (discount.mode === "full") {
    return `${name} will get a link to pay ${list}.`;
  }
  const paidLabel = formatPlanPrice(paid);
  return `${name} will get a link to pay ${paidLabel} (${discount.percentOff}% off ${list}).`;
}