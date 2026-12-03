import { NextRequest, NextResponse } from "next/server";
import {
  consultSessionCreatorForTests,
  createConsultCheckoutSession,
  parseCheckoutRequest,
} from "@/lib/consult-checkout";
import { getConsultStore } from "@/lib/consult-store";
import { getStripe } from "@/lib/stripe-client";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: NextRequest) {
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

  const priceId = process.env.STRIPE_CONSULT_PRICE_ID?.trim();
  const testCreator = consultSessionCreatorForTests();
  if (!priceId || (!testCreator && !process.env.STRIPE_SECRET_KEY?.trim())) {
    return NextResponse.json(
      { ok: false, error: "Checkout is not available yet." },
      { status: 503 }
    );
  }

  const store = getConsultStore();
  const existing = await store.getByAssessmentId(parsed.assessmentId);
  if (existing?.paidAt) {
    return NextResponse.json({
      ok: true,
      alreadyPaid: true,
      next: `/assessment/consult/success?assessmentId=${encodeURIComponent(parsed.assessmentId)}`,
    });
  }

  try {
    const created = await createConsultCheckoutSession({
      createSession:
        testCreator ??
        ((params, options) => getStripe().checkout.sessions.create(params, options)),
      store,
      origin: request.nextUrl.origin,
      priceId,
      assessmentId: parsed.assessmentId,
      email: parsed.email,
      name: parsed.name,
    });
    return NextResponse.json({ ok: true, url: created.url });
  } catch (error) {
    console.info("Consult checkout session was not created.");
    console.info(error instanceof Error ? error.name : "Error");
    return NextResponse.json(
      { ok: false, error: "We couldn't start checkout. Please try again." },
      { status: 502 }
    );
  }
}
