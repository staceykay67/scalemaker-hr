import type Stripe from "stripe";
import { CONSULT_PRODUCT } from "@/lib/consult-copy";
import { isAssessmentId } from "@/lib/consult-intake";
import {
  encodeCompanyAreasParam,
  quoteMultiCompanyPlan,
  type MultiCompanyPlanQuote,
} from "@/lib/multi-company-plan";
import { readMultiCompanyFromBody } from "@/lib/multi-company-server";
import { sanitizePromoCode } from "@/lib/promo-code";
import { planLineItems, quotePlanAreas, type PlanQuote } from "@/lib/plan-pricing";
import { markConsultantHostedAssessment } from "@/lib/consultant-host-metadata";
import type { ConsultStore } from "@/lib/consult-store";

/** Stable Dashboard label for this Checkout flow. Sessions share it. */
export const CONSULT_INTEGRATION_IDENTIFIER = "plan_b_consult_bwkhmqrz";

export type CheckoutRequest =
  | {
      ok: true;
      assessmentId: string;
      email: string;
      name: string;
      quote: PlanQuote;
      multi: false;
      promoCode: string | null;
    }
  | {
      ok: true;
      assessmentId: string;
      email: string;
      name: string;
      quote: MultiCompanyPlanQuote;
      multi: true;
      promoCode: string | null;
    }
  | { ok: false; error: string };

export function isConsultEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && value.length <= 200;
}

export function parseCheckoutRequest(body: unknown): CheckoutRequest {
  if (!body || typeof body !== "object") {
    return { ok: false, error: "Checkout details are missing." };
  }
  const source = body as Record<string, unknown>;
  const assessmentId = typeof source.assessmentId === "string" ? source.assessmentId.trim() : "";
  const email = typeof source.email === "string" ? source.email.trim().toLowerCase() : "";
  const name = typeof source.name === "string" ? source.name.trim() : "";
  if (!isAssessmentId(assessmentId)) {
    return { ok: false, error: "Open checkout from your assessment results." };
  }
  if (!isConsultEmail(email)) {
    return { ok: false, error: "Enter the email address for your receipt and Project Plan Review." };
  }
  if (!name || name.length > 120) {
    return { ok: false, error: "Enter the name to use on the Project Plan Review booking." };
  }

  const multiBundle = readMultiCompanyFromBody({ multiCompany: source.multiCompany });
  const explicitGroupId =
    typeof source.groupId === "string" ? source.groupId.trim().slice(0, 80) : "";
  const groupId = multiBundle?.state.groupId ?? explicitGroupId;

  if (multiBundle && groupId) {
    const quoted = quoteMultiCompanyPlan({
      sharedAreas: source.sharedAreas ?? source.areas,
      companyAreas: source.companyAreas,
      routing: multiBundle.routing,
      companies: multiBundle.state.companies,
      groupId,
    });
    if (!quoted.ok) return quoted;
    const supplied = suppliedAmount(source);
    if (supplied !== null && supplied !== quoted.quote.amountCents) {
      return { ok: false, error: "The price doesn't match the areas selected." };
    }
    return {
      ok: true,
      assessmentId,
      email,
      name,
      quote: quoted.quote,
      multi: true,
      promoCode: sanitizePromoCode(source.promoCode),
    };
  }

  const quoted = quotePlanAreas(source.areas);
  if (!quoted.ok) return quoted;
  const supplied = suppliedAmount(source);
  if (supplied !== null && supplied !== quoted.quote.amountCents) {
    return { ok: false, error: "The price doesn't match the areas selected." };
  }
  return {
    ok: true,
    assessmentId,
    email,
    name,
    quote: quoted.quote,
    multi: false,
    promoCode: sanitizePromoCode(source.promoCode),
  };
}

function suppliedAmount(source: Record<string, unknown>): number | null {
  for (const key of ["amountCents", "amount", "price", "unitAmount"] as const) {
    if (!(key in source) || source[key] === undefined || source[key] === null || source[key] === "") {
      continue;
    }
    const value = typeof source[key] === "number" ? source[key] : Number(source[key]);
    return Number.isFinite(value) ? value : -1;
  }
  return null;
}

function cancelUrl(
  origin: string,
  assessmentId: string,
  areas: string,
  multiQuote: MultiCompanyPlanQuote | null
): string {
  const params = new URLSearchParams({
    assessmentId,
    areas,
    canceled: "1",
  });
  if (multiQuote) {
    params.set("groupId", multiQuote.groupId);
    params.set("planCount", String(multiQuote.extraCompanyCount > 0 ? 2 : 1));
    const encoded = encodeCompanyAreasParam(multiQuote.companyAreas);
    if (encoded) params.set("companyAreas", encoded);
  }
  return `${origin}/assessment/consult?${params.toString()}`;
}

export async function createConsultCheckoutSession(input: {
  createSession: (
    params: Stripe.Checkout.SessionCreateParams,
    options?: Stripe.RequestOptions
  ) => Promise<{ id: string; url: string | null }>;
  store: ConsultStore;
  origin: string;
  quote: PlanQuote | MultiCompanyPlanQuote;
  assessmentId: string;
  email: string;
  name: string;
  multi?: boolean;
  promotionCodeId?: string | null;
  promoCodeLabel?: string | null;
  hostedSession?: boolean;
}): Promise<{ url: string; sessionId: string }> {
  const origin = input.origin.replace(/\/$/, "");
  const areas = input.quote.areas.join(",");
  const multiQuote = input.multi ? (input.quote as MultiCompanyPlanQuote) : null;
  const metadata: Record<string, string> = {
    assessmentId: input.assessmentId,
    email: input.email,
    customerName: input.name,
    product: CONSULT_PRODUCT,
    areas,
    amountCents: String(input.quote.amountCents),
    callMinutes: String(input.quote.callMinutes),
  };
  if (input.hostedSession) {
    metadata.hostedSession = "true";
  }
  if (multiQuote) {
    metadata.groupId = multiQuote.groupId;
    metadata.sharedAreas = multiQuote.sharedAreas.join(",");
    metadata.companyAreas = encodeCompanyAreasParam(multiQuote.companyAreas);
    metadata.planCount = String(multiQuote.extraCompanyCount > 0 ? 2 : 1);
    metadata.extraCompanyCount = String(multiQuote.extraCompanyCount);
  }

  const promoSuffix = input.promotionCodeId
    ? `-promo-${input.promoCodeLabel ?? input.promotionCodeId}`
    : "";
  const baseKey = multiQuote
    ? `plan-b-mc-${multiQuote.groupId}-${input.email}-${multiQuote.sharedAreas.join("-")}`
    : `plan-b-${input.assessmentId}-${input.email}-${input.quote.areas.join("-")}`;

  const sessionParams: Stripe.Checkout.SessionCreateParams = {
    mode: "payment",
    client_reference_id: input.assessmentId,
    customer_email: input.email,
    metadata,
    line_items: planLineItems(input.quote, {
      extraCompanyCount: multiQuote?.extraCompanyCount ?? 0,
      extraCompanyAmountCents: multiQuote?.extraCompanyAmountCents ?? 0,
    }),
    success_url: `${origin}/assessment/consult/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: cancelUrl(origin, input.assessmentId, areas, multiQuote),
    integration_identifier: CONSULT_INTEGRATION_IDENTIFIER,
  };
  if (input.promotionCodeId) {
    sessionParams.discounts = [{ promotion_code: input.promotionCodeId }];
  } else {
    sessionParams.allow_promotion_codes = true;
  }

  const session = await input.createSession(sessionParams, {
    idempotencyKey: `${baseKey}${promoSuffix}`,
  });
  if (!session.url) {
    throw new Error("Stripe Checkout did not return a URL.");
  }
  await input.store.upsertPending({
    assessmentId: input.assessmentId,
    email: input.email,
    customerName: input.name,
    stripeSessionId: session.id,
    selectedAreas: input.quote.areas,
    amountCents: input.quote.amountCents,
  });
  if (input.hostedSession) {
    markConsultantHostedAssessment(input.assessmentId);
  }
  return { url: session.url, sessionId: session.id };
}

type SessionCreator = (
  params: Stripe.Checkout.SessionCreateParams,
  options?: Stripe.RequestOptions
) => Promise<{ id: string; url: string | null }>;

let sessionCreatorForTests: SessionCreator | null = null;

export function setConsultSessionCreatorForTests(creator: SessionCreator | null) {
  sessionCreatorForTests = creator;
}

export function consultSessionCreatorForTests(): SessionCreator | null {
  return sessionCreatorForTests;
}