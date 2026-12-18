/**
 * Single source of truth for price amounts and derived customer-facing price labels.
 * Values mirror Rich's Pricing Guide:
 * https://docs.google.com/document/d/1o-o1nJQDzRz-uHXg629oc6NJ0y8so-KcIdRFHIs3ZQQ/edit
 * Update the Pricing Guide first, then sync these numbers.
 */

export const PLAN_AREA_PRICES_CENTS = {
  2: 24900,
  3: 37800,
  4: 44900,
} as const;

/** Stripe Checkout line-item split for a 3-area plan (must sum to the 3-area bundle). */
export const PLAN_THREE_AREA_LINE_ITEMS_CENTS = {
  base: 24900,
  additionalArea: 12900,
} as const;

/** Paid consult / 2-area project plan entry price (same as the 2-area bundle). */
export const CONSULT_STARTING_PRICE_CENTS = PLAN_AREA_PRICES_CENTS[2];

/**
 * Per additional company plan in multi-company checkout.
 * 0 means pricing is not finalized: show {@link EXTRA_COMPANY_PRICE_COMING_SOON_LABEL} and omit Stripe lines.
 */
export const EXTRA_COMPANY_AMOUNT_CENTS = 0;

export const EXTRA_COMPANY_PRICE_COMING_SOON_LABEL = "Price coming soon";

export const PLAN_CREDIT_WINDOW_DAYS = 30;

export function formatUsdFromCents(cents: number): string {
  return `$${cents / 100}`;
}

export const CONSULT_PRICE_LABEL = formatUsdFromCents(CONSULT_STARTING_PRICE_CENTS);

export function planRateLine(callMinutes: { 2: number; 3: number; 4: number }): string {
  return (
    `The plan is ${formatUsdFromCents(PLAN_AREA_PRICES_CENTS[2])} for 2 areas, with a ${callMinutes[2]}-minute walkthrough call. ` +
    `Three areas are ${formatUsdFromCents(PLAN_AREA_PRICES_CENTS[3])}, with a ${callMinutes[3]}-minute walkthrough call. ` +
    `Four areas are ${formatUsdFromCents(PLAN_AREA_PRICES_CENTS[4])}, with a ${callMinutes[4]}-minute walkthrough call.`
  );
}

export function planEmailLinkLabel(): string {
  return `Review your areas and continue, starting at ${formatUsdFromCents(PLAN_AREA_PRICES_CENTS[2])}`;
}

export function planCreditPayLine(): string {
  return `The amount you pay is credited toward future HR services with Scalemaker HR, including Fractional HR, if you book within ${PLAN_CREDIT_WINDOW_DAYS} days of your walkthrough call.`;
}

export function planCreditPaidLine(): string {
  return `The amount you paid is credited toward future HR services with Scalemaker HR, including Fractional HR, if you book within ${PLAN_CREDIT_WINDOW_DAYS} days of your walkthrough call.`;
}

export function extraCompanyPriceLabel(amountCents: number): string {
  if (amountCents <= 0) return EXTRA_COMPANY_PRICE_COMING_SOON_LABEL;
  return formatUsdFromCents(amountCents);
}