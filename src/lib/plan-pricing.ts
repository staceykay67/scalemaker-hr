import { CATEGORIES, type CategoryId } from "@/lib/assessment-data";
import {
  EXTRA_COMPANY_AMOUNT_CENTS,
  PLAN_AREA_PRICES_CENTS,
  PLAN_THREE_AREA_LINE_ITEMS_CENTS,
  formatUsdFromCents,
  planCreditPaidLine,
  planCreditPayLine,
  planEmailLinkLabel,
  planRateLine,
} from "@/lib/pricing-config";

/** Stripe Checkout product name for every plan line item. */
export const PLAN_PRODUCT_NAME = "Project Plan Review";

export const PLAN_MIN_AREAS = 2;
export const PLAN_MAX_AREAS = 4;

/** Server-side amounts in cents. Four areas is the bundle price in pricing-config, never $507. */
export const PLAN_AMOUNTS = PLAN_AREA_PRICES_CENTS;

/** Per extra company plan in multi-company checkout; 0 until pricing is finalized. */
export const EXTRA_COMPANY_AMOUNT = EXTRA_COMPANY_AMOUNT_CENTS;

/** 2 areas 60 minutes, 3 areas 90 minutes, 4 areas 120 minutes. */
export const PLAN_CALL_MINUTES = {
  2: 60,
  3: 90,
  4: 120,
} as const;

/**
 * Compliance badge mapping. These risks recommend an area. They do not check it.
 * wage, policies, and licenses (records) map to HR Foundation and Compliance.
 * complaint and conflict map to Performance and Employee Relations.
 * Business-impact risks are not this badge.
 */
export const COMPLIANCE_RISK_AREAS: Record<string, CategoryId> = {
  wage: "foundation",
  policies: "foundation",
  licenses: "foundation",
  complaint: "performance",
  conflict: "performance",
};

export const PLAN_RATE_LINE = planRateLine(PLAN_CALL_MINUTES);

export const PLAN_OFFER_HEADING = "A 90-day HR project plan and walkthrough";

export const PLAN_OFFER_BODY =
  "The report above is yours to keep. The assessment is complimentary. If you want the full 90-day HR project plan for the areas you choose, with detailed step-by-step instructions for implementing it, plus a walkthrough call, you can start here.";

export const PLAN_OFFER_DETAIL =
  "The plan is a practical starting point, not a full diagnostic. We will walk through it together and adjust it on the call. The final plan is yours to keep.";

export const PLAN_CHOOSER_HEADING = "Choose the areas for your plan";

export const PLAN_CHOOSER_HELPER =
  "We've preselected your two lowest-scoring areas. You can change this. The plan covers 2 to 4 areas.";

export const PLAN_NEED_TWO = "Please choose at least 2 areas to continue.";

export const PLAN_MAX_NOTICE =
  "You can include up to 4 areas in this plan. To add this one, uncheck another area first.";

export const PLAN_BADGE = "We recommend addressing this";

export const PLAN_BADGE_HELP =
  "This is a recommendation, not a requirement. You can leave this area unchecked.";

export const PLAN_CREDIT_PAY = planCreditPayLine();

export const PLAN_CREDIT_PAID = planCreditPaidLine();

export const PLAN_BOOKING_LATER = "We'll email you a booking link within one business day.";

/** Shown on the site booking page when Google Calendar is not connected yet. */
export const PLAN_BOOKING_NOT_CONNECTED =
  "We will email you within one business day to schedule.";

export const PLAN_QUESTIONS_BEFORE =
  "Questions before you decide? Email staceykay@scalemakerhr.com or call (707) 722-5347.";

export const PLAN_QUESTIONS_AFTER =
  "Questions? Email staceykay@scalemakerhr.com or call (707) 722-5347.";

export const PLAN_EMAIL_LINK_LABEL = planEmailLinkLabel();

export const INSUFFICIENT_RESULTS_CLOSE =
  "When you have a moment, you can go back and answer more of the statements so we can give you an overall score. If you would rather talk first, email staceykay@scalemakerhr.com or call (707) 722-5347.";

const CATEGORY_IDS = new Set<string>(CATEGORIES.map((category) => category.id));

export type PlanCallMinutes = (typeof PLAN_CALL_MINUTES)[keyof typeof PLAN_CALL_MINUTES];

export type PlanLine = {
  quantity: 1;
  price_data: {
    currency: "usd";
    unit_amount: number;
    product_data: { name: string; description: string };
  };
};

export type PlanQuote = {
  areas: CategoryId[];
  areaNames: string[];
  amountCents: number;
  priceLabel: string;
  callMinutes: PlanCallMinutes;
  callLabel: string;
  totalLine: string;
  buttonLabel: string;
  bookLabel: string;
};

export function formatPlanPrice(cents: number): string {
  return formatUsdFromCents(cents);
}

export function complianceCategoryIds(risks: readonly string[]): Set<CategoryId> {
  const ids = new Set<CategoryId>();
  for (const risk of risks) {
    const area = COMPLIANCE_RISK_AREAS[risk];
    if (area) ids.add(area);
  }
  return ids;
}

export function formatAreaList(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`;
}

export function quotePlanAreas(
  input: unknown
): { ok: true; quote: PlanQuote } | { ok: false; error: string } {
  const ids = readAreaIds(input);
  if (!ids) return { ok: false, error: "Choose areas from the assessment." };
  if (ids.length < PLAN_MIN_AREAS) return { ok: false, error: PLAN_NEED_TWO };
  if (ids.length > PLAN_MAX_AREAS) return { ok: false, error: PLAN_MAX_NOTICE };

  const ordered = CATEGORIES.map((category) => category.id).filter((id) => ids.includes(id));
  const count = ordered.length as 2 | 3 | 4;
  const amountCents = PLAN_AMOUNTS[count];
  const callMinutes = PLAN_CALL_MINUTES[count];
  const priceLabel = formatPlanPrice(amountCents);
  const callLabel = `${callMinutes}-minute`;
  const areaNames = ordered.map(
    (id) => CATEGORIES.find((category) => category.id === id)?.name ?? id
  );

  return {
    ok: true,
    quote: {
      areas: ordered,
      areaNames,
      amountCents,
      priceLabel,
      callMinutes,
      callLabel,
      totalLine: `Your total: ${priceLabel} for ${count} areas, including a ${callLabel} walkthrough call.`,
      buttonLabel: `Continue to payment, ${priceLabel}`,
      bookLabel: `Book your ${callLabel} walkthrough`,
    },
  };
}

export function planLineItems(
  quote: PlanQuote,
  options?: { extraCompanyCount?: number; extraCompanyAmountCents?: number }
): PlanLine[] {
  const items = basePlanLineItems(quote);
  const extraCount = options?.extraCompanyCount ?? 0;
  const extraAmount = options?.extraCompanyAmountCents ?? EXTRA_COMPANY_AMOUNT * extraCount;
  if (extraCount > 0 && extraAmount > 0) {
    items.push(
      line(
        extraAmount,
        `Additional company plan (${extraCount} ${extraCount === 1 ? "company" : "companies"})`
      )
    );
  }
  return items;
}

function basePlanLineItems(quote: PlanQuote): PlanLine[] {
  if (quote.areas.length === 3) {
    return [
      line(
        PLAN_THREE_AREA_LINE_ITEMS_CENTS.base,
        "90-day HR project plan for 3 areas, with a 90-minute walkthrough call"
      ),
      line(PLAN_THREE_AREA_LINE_ITEMS_CENTS.additionalArea, "Additional plan area"),
    ];
  }
  if (quote.areas.length === 4) {
    return [
      line(
        PLAN_AREA_PRICES_CENTS[4],
        "90-day HR project plan for 4 areas, with a 120-minute walkthrough call"
      ),
    ];
  }
  return [
    line(
      PLAN_AREA_PRICES_CENTS[2],
      "90-day HR project plan for 2 areas, with a 60-minute walkthrough call"
    ),
  ];
}

export function singleCompanyPlanLineItems(quote: PlanQuote): PlanLine[] {
  return basePlanLineItems(quote);
}

export function paymentReceivedLine(quote: PlanQuote): string {
  return paymentReceivedLineForAmount(quote, quote.amountCents);
}

export function paymentReceivedLineForAmount(quote: PlanQuote, amountPaidCents: number | null): string {
  const areas = formatAreaList(quote.areaNames);
  const call = quote.callLabel;
  if (amountPaidCents === 0) {
    return `We've received your complimentary order for a 90-day HR project plan covering ${areas}, including a ${call} walkthrough call.`;
  }
  const paidLabel =
    amountPaidCents != null && amountPaidCents !== quote.amountCents
      ? formatPlanPrice(amountPaidCents)
      : quote.priceLabel;
  return `We've received your payment of ${paidLabel} for a 90-day HR project plan covering ${areas}, including a ${call} walkthrough call.`;
}

/** Internal email and calendar lines: list price, promotion, and amount paid (including $0). */
export function consultPaymentInternalSummary(input: {
  selectedAreas: string[];
  amountPaidCents: number | null;
}): string {
  const quoted = quotePlanAreas(input.selectedAreas);
  const listCents = quoted.ok ? quoted.quote.amountCents : null;
  const listLabel = quoted.ok ? quoted.quote.priceLabel : null;
  const paid = input.amountPaidCents;

  if (paid === 0 && listCents != null && listCents > 0) {
    return `Payment: Complimentary promotion. List price ${listLabel}. Amount paid $0.`;
  }
  if (paid != null && listCents != null && paid < listCents) {
    return `Payment: ${formatPlanPrice(paid)} after promotion (list price ${listLabel}).`;
  }
  if (paid != null) {
    return `Payment: ${formatPlanPrice(paid)}.`;
  }
  if (listLabel) {
    return `Payment: ${listLabel} (amount not recorded yet).`;
  }
  return "Payment: (not recorded).";
}

function line(unitAmount: number, description: string): PlanLine {
  return {
    quantity: 1,
    price_data: {
      currency: "usd",
      unit_amount: unitAmount,
      product_data: {
        name: PLAN_PRODUCT_NAME,
        description,
      },
    },
  };
}

function readAreaIds(input: unknown): CategoryId[] | null {
  const raw = Array.isArray(input)
    ? input
    : typeof input === "string"
      ? input.split(",")
      : null;
  if (!raw) return null;
  const seen = new Set<string>();
  const ids: CategoryId[] = [];
  for (const item of raw) {
    const id = typeof item === "string" ? item.trim() : "";
    if (!id || seen.has(id)) continue;
    if (!CATEGORY_IDS.has(id)) return null;
    seen.add(id);
    ids.push(id as CategoryId);
  }
  return ids;
}
