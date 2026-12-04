import type Stripe from "stripe";
import { CONSULT_PRODUCT } from "@/lib/consult-copy";
import { isAssessmentId } from "@/lib/consult-intake";
import type { ConsultStore } from "@/lib/consult-store";

/** Stable Dashboard label for this Checkout flow. Sessions share it. */
export const CONSULT_INTEGRATION_IDENTIFIER = "plan_b_consult_bwkhmqrz";

export type CheckoutRequest =
  | { ok: true; assessmentId: string; email: string; name: string }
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
  return { ok: true, assessmentId, email, name };
}

export async function createConsultCheckoutSession(input: {
  createSession: (
    params: Stripe.Checkout.SessionCreateParams,
    options?: Stripe.RequestOptions
  ) => Promise<{ id: string; url: string | null }>;
  store: ConsultStore;
  origin: string;
  priceId: string;
  assessmentId: string;
  email: string;
  name: string;
}): Promise<{ url: string; sessionId: string }> {
  const origin = input.origin.replace(/\/$/, "");
  const session = await input.createSession(
    {
      mode: "payment",
      client_reference_id: input.assessmentId,
      customer_email: input.email,
      metadata: {
        assessmentId: input.assessmentId,
        email: input.email,
        customerName: input.name,
        product: CONSULT_PRODUCT,
      },
      line_items: [{ price: input.priceId, quantity: 1 }],
      success_url: `${origin}/assessment/consult/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/assessment/consult?assessmentId=${encodeURIComponent(input.assessmentId)}&canceled=1`,
      integration_identifier: CONSULT_INTEGRATION_IDENTIFIER,
    },
    { idempotencyKey: `plan-b-${input.assessmentId}-${input.email}` }
  );
  if (!session.url) {
    throw new Error("Stripe Checkout did not return a URL.");
  }
  await input.store.upsertPending({
    assessmentId: input.assessmentId,
    email: input.email,
    customerName: input.name,
    stripeSessionId: session.id,
  });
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
