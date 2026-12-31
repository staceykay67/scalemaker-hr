import type Stripe from "stripe";
import { markConsultantHostedAssessment } from "@/lib/consultant-host-metadata";
import { scheduleCommandCenterEnrollmentSync } from "@/lib/command-center-enrollment";
import { CONSULT_PRODUCT } from "@/lib/consult-copy";
import { isAssessmentId } from "@/lib/consult-intake";
import { quotePlanAreas } from "@/lib/plan-pricing";
import type { ConsultStore } from "@/lib/consult-store";
import {
  checkoutSessionAmountDiscountCents,
  checkoutSessionAmountTotalCents,
  isCheckoutPaymentComplete,
} from "@/lib/stripe-checkout-payment";

export const CONSULT_PAID_EVENT_TYPES = [
  "checkout.session.completed",
  "checkout.session.async_payment_succeeded",
] as const;

export type FulfillmentResult = {
  handled: boolean;
  paid: boolean;
  alreadyPaid: boolean;
  assessmentId?: string;
};

function readSession(object: unknown): {
  id: string;
  mode: string;
  paymentStatus: string;
  assessmentId: string;
  email: string;
  customerName: string;
  product: string;
  areas: string;
  groupId: string;
  companyAreas: string;
  amountTotalCents: number | null;
  amountDiscountCents: number | null;
  hostedSession: boolean;
} | null {
  if (!object || typeof object !== "object") return null;
  const session = object as Stripe.Checkout.Session;
  if (typeof session.id !== "string" || !session.id) return null;
  const metadata = session.metadata ?? {};
  const email =
    metadata.email?.trim() ||
    session.customer_email?.trim() ||
    session.customer_details?.email?.trim() ||
    "";
  const assessmentId = metadata.assessmentId?.trim() || session.client_reference_id?.trim() || "";
  const customerName = metadata.customerName?.trim() || session.customer_details?.name?.trim() || "";
  return {
    id: session.id,
    mode: session.mode ?? "",
    paymentStatus: session.payment_status ?? "",
    assessmentId,
    email,
    customerName,
    product: metadata.product?.trim() ?? "",
    areas: metadata.areas?.trim() ?? "",
    groupId: metadata.groupId?.trim() ?? "",
    companyAreas: metadata.companyAreas?.trim() ?? "",
    amountTotalCents: checkoutSessionAmountTotalCents(session),
    amountDiscountCents: checkoutSessionAmountDiscountCents(session),
    hostedSession: metadata.hostedSession === "true",
  };
}

export async function fulfillConsultCheckoutEvent(
  store: ConsultStore,
  event: { type: string; data: { object: unknown } }
): Promise<FulfillmentResult> {
  if (event.type === "checkout.session.async_payment_failed") {
    return { handled: true, paid: false, alreadyPaid: false };
  }
  if (!CONSULT_PAID_EVENT_TYPES.includes(event.type as (typeof CONSULT_PAID_EVENT_TYPES)[number])) {
    return { handled: false, paid: false, alreadyPaid: false };
  }

  const session = readSession(event.data.object);
  if (!session || session.product !== CONSULT_PRODUCT) {
    console.info(`Consult webhook ignored session ${session?.id ?? "unknown"}: not a plan-b consult.`);
    return { handled: false, paid: false, alreadyPaid: false };
  }
  if (session.mode && session.mode !== "payment") {
    console.info(`Consult webhook ignored session ${session.id}: mode is not payment.`);
    return { handled: false, paid: false, alreadyPaid: false };
  }
  if (!isCheckoutPaymentComplete(session.paymentStatus)) {
    console.info(`Consult webhook left session ${session.id} unpaid until payment succeeds.`);
    return { handled: true, paid: false, alreadyPaid: false };
  }
  if (!isAssessmentId(session.assessmentId) || !session.email) {
    console.info(`Consult webhook ignored session ${session.id}: missing assessment id or email.`);
    return { handled: false, paid: false, alreadyPaid: false };
  }

  const quoted = quotePlanAreas(session.areas);
  const amountCents =
    session.amountTotalCents ??
    (quoted.ok ? quoted.quote.amountCents : undefined);
  if (session.amountTotalCents === 0 && session.amountDiscountCents) {
    console.info(
      `Consult webhook recorded complimentary checkout ${session.id} (discount ${session.amountDiscountCents} cents).`
    );
  }

  if (session.hostedSession) {
    markConsultantHostedAssessment(session.assessmentId);
  }

  const result = await store.markPaid({
    assessmentId: session.assessmentId,
    email: session.email.toLowerCase(),
    customerName: session.customerName,
    stripeSessionId: session.id,
    groupId: session.groupId || null,
    companyAreasEncoded: session.companyAreas || null,
    selectedAreas: quoted.ok ? quoted.quote.areas : undefined,
    amountCents,
  });
  if (!result.alreadyPaid) {
    scheduleCommandCenterEnrollmentSync(store, result.record);
  }
  return {
    handled: true,
    paid: true,
    alreadyPaid: result.alreadyPaid,
    assessmentId: result.record.assessmentId,
  };
}