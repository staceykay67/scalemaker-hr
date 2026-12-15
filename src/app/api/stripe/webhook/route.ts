import { NextRequest, NextResponse } from "next/server";
import { fulfillConsultCheckoutEvent } from "@/lib/consult-fulfillment";
import { sendClientPlanConfirmation } from "@/lib/plan-mail";
import { getConsultStore } from "@/lib/consult-store";
import { getStripe } from "@/lib/stripe-client";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!webhookSecret || !process.env.STRIPE_SECRET_KEY?.trim()) {
    console.info("Stripe webhook rejected: Stripe environment variables are not set.");
    return NextResponse.json({ error: "Webhook is not configured." }, { status: 500 });
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json({ error: "Missing Stripe signature." }, { status: 400 });
  }

  const payload = await request.text();
  let event;
  try {
    event = getStripe().webhooks.constructEvent(payload, signature, webhookSecret);
  } catch {
    console.info("Stripe webhook signature verification failed.");
    return NextResponse.json({ error: "Invalid Stripe signature." }, { status: 400 });
  }

  try {
    const store = getConsultStore();
    const result = await fulfillConsultCheckoutEvent(store, event);
    if (result.paid && !result.alreadyPaid && result.assessmentId) {
      const record = await store.getByAssessmentId(result.assessmentId);
      if (record) {
        try {
          await sendClientPlanConfirmation(record);
        } catch (error) {
          console.info("Client plan confirmation was not sent.");
          console.info(error instanceof Error ? error.name : "Error");
        }
      }
    }
    return NextResponse.json({ received: true, ...result });
  } catch (error) {
    console.info("Stripe webhook fulfillment failed.");
    console.info(error instanceof Error ? error.name : "Error");
    return NextResponse.json({ error: "Could not record the payment." }, { status: 500 });
  }
}
