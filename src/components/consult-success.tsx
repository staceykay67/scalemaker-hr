"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { CONSULT_REFUND_POLICY } from "@/lib/consult-copy";
import {
  PLAN_BOOKING_LATER,
  PLAN_CREDIT_PAID,
  formatAreaList,
} from "@/lib/plan-pricing";
import { CONTACT_EMAIL, CONTACT_PHONE_DISPLAY, CONTACT_PHONE_TEL } from "@/lib/site-contact";
import { cn } from "@/lib/utils";

type PaidDetails = {
  paid: boolean;
  assessmentId?: string;
  email?: string;
  customerName?: string;
  areaNames?: string[];
  priceLabel?: string | null;
  callLabel?: string | null;
  bookLabel?: string | null;
  bookingUrl?: string | null;
  intakePath?: string;
};

export function ConsultSuccess({
  sessionId = "",
  assessmentId = "",
}: {
  sessionId?: string;
  assessmentId?: string;
}) {
  const [status, setStatus] = useState<"checking" | "paid" | "pending" | "missing">("checking");
  const [details, setDetails] = useState<PaidDetails | null>(null);
  const [booked, setBooked] = useState(false);

  useEffect(() => {
    if (!sessionId && !assessmentId) {
      setStatus("missing");
      return;
    }
    let cancelled = false;
    let attempts = 0;
    let timer = 0;

    async function tick() {
      const params = new URLSearchParams();
      if (sessionId) params.set("session_id", sessionId);
      if (assessmentId) params.set("assessmentId", assessmentId);
      try {
        const response = await fetch(`/api/consult/session?${params.toString()}`);
        const body = (await response.json()) as PaidDetails;
        if (cancelled) return;
        if (body.paid && body.intakePath) {
          setDetails(body);
          setStatus("paid");
          return;
        }
      } catch {
        if (cancelled) return;
      }
      attempts += 1;
      if (attempts >= 8) {
        setStatus("pending");
        return;
      }
      timer = window.setTimeout(() => {
        void tick();
      }, 2000);
    }

    void tick();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [sessionId, assessmentId]);

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
      <p className="text-sm font-medium text-sage">Project-plan consult</p>
      <h1 className="mt-2 font-heading text-3xl font-bold text-forest">
        {status === "paid" ? "Thank you. Your plan is paid." : "Confirming your payment"}
      </h1>

      {status === "checking" ? (
        <p className="mt-4 text-sm text-muted-foreground">Checking the payment record…</p>
      ) : null}

      {status === "missing" ? (
        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
          We couldn&apos;t find a payment to confirm. Return to your results and start checkout again.
        </p>
      ) : null}

      {status === "pending" ? (
        <div className="mt-4 space-y-3 text-sm leading-relaxed text-muted-foreground">
          <p>
            Stripe is still confirming this payment. Refresh this page in a moment. If it still
            doesn&apos;t confirm, email{" "}
            <a className="text-forest underline-offset-4 hover:underline" href={`mailto:${CONTACT_EMAIL}`}>
              {CONTACT_EMAIL}
            </a>{" "}
            {sessionId ? `and include session ${sessionId}.` : "and include the time you paid."}
          </p>
        </div>
      ) : null}

      {status === "paid" && details?.intakePath ? (
        <div className="mt-8 space-y-6">
          <section className="rounded-xl border bg-white p-5">
            <h2 className="font-heading text-xl font-semibold text-forest">Thank you. Your plan is paid.</h2>
            <div className="mt-3 space-y-3 text-sm leading-relaxed text-muted-foreground">
              <p>
                {details.priceLabel && details.callLabel
                  ? `We've received your payment of ${details.priceLabel} for a 90-day HR project plan covering ${formatAreaList(details.areaNames ?? [])}, including a ${details.callLabel} walkthrough call.`
                  : "We've received your payment for a 90-day HR project plan and walkthrough call."}
              </p>
              <p>
                Next, pick a time for your call. We will prepare your plan before we meet and walk through it with you. The final plan is yours to keep after the call.
              </p>
              <p>{PLAN_CREDIT_PAID}</p>
              <p>{CONSULT_REFUND_POLICY}</p>
            </div>
            {details.bookingUrl ? (
              <a
                href={details.bookingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(buttonVariants(), "mt-4 inline-flex h-auto min-h-11 whitespace-normal px-5 py-2.5 font-semibold")}
                onClick={() => {
                  setBooked(true);
                  if (!details.assessmentId) return;
                  void fetch("/api/consult/booking", {
                    method: "POST",
                    headers: { "content-type": "application/json" },
                    body: JSON.stringify({ assessmentId: details.assessmentId }),
                  });
                }}
              >
                {details.bookLabel || "Book your walkthrough"}
              </a>
            ) : (
              <p className="mt-4 text-sm leading-relaxed">{PLAN_BOOKING_LATER}</p>
            )}
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
              Questions? Email{" "}
              <a className="text-forest underline-offset-4 hover:underline" href={`mailto:${CONTACT_EMAIL}`}>
                {CONTACT_EMAIL}
              </a>{" "}
              or call{" "}
              <a className="text-forest underline-offset-4 hover:underline" href={`tel:${CONTACT_PHONE_TEL}`}>
                {CONTACT_PHONE_DISPLAY}
              </a>
              .
            </p>
          </section>
          {booked ? (
            <section className="rounded-xl border bg-white p-5">
              <h2 className="font-heading text-xl font-semibold text-forest">Your walkthrough is booked</h2>
              <dl className="mt-3 space-y-2 text-sm leading-relaxed text-muted-foreground">
                <div>
                  <dt className="font-medium text-foreground">When</dt>
                  <dd>You choose the time on the booking page.</dd>
                </div>
                <div>
                  <dt className="font-medium text-foreground">Length</dt>
                  <dd>{details.callLabel ? `${details.callLabel} walkthrough` : "Walkthrough call"}</dd>
                </div>
                <div>
                  <dt className="font-medium text-foreground">Areas</dt>
                  <dd>{formatAreaList(details.areaNames ?? []) || "The areas on your plan"}</dd>
                </div>
                <div>
                  <dt className="font-medium text-foreground">Amount paid</dt>
                  <dd>{details.priceLabel || "Your plan payment"}</dd>
                </div>
              </dl>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                We look forward to walking through your 90-day HR project plan with you. The final plan is yours to keep after the call.
              </p>
            </section>
          ) : null}
          <Link
            href={details.intakePath}
            className={cn(buttonVariants({ variant: "outline" }), "inline-flex h-11 px-5 font-semibold")}
          >
            Continue to your intake
          </Link>
        </div>
      ) : null}
    </div>
  );
}
