"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { CONSULT_REFUND_POLICY } from "@/lib/consult-copy";
import {
  PLAN_BOOKING_NOT_CONNECTED,
  PLAN_CREDIT_PAID,
  formatAreaList,
} from "@/lib/plan-pricing";
import { CONTACT_EMAIL, CONTACT_PHONE_DISPLAY, CONTACT_PHONE_TEL } from "@/lib/site-contact";
import { cn } from "@/lib/utils";

type PaidDetails = {
  paid: boolean;
  complimentary?: boolean;
  assessmentId?: string;
  email?: string;
  customerName?: string;
  areaNames?: string[];
  priceLabel?: string | null;
  callLabel?: string | null;
  bookLabel?: string | null;
  bookingPath?: string | null;
  booked?: boolean;
  bookingStart?: string | null;
  calendarConnected?: boolean;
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
        if (body.paid) {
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

  const showBookCta = details && !details.booked && details.bookingPath && details.calendarConnected;
  const bookCtaLabel = details?.booked
    ? "View booking details"
    : details?.bookLabel || "Pick your call time";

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

      {status === "paid" && details ? (
        <div className="mt-8 space-y-6">
          <section className="rounded-xl border bg-white p-5">
            <h2 className="font-heading text-xl font-semibold text-forest">Thank you. Your plan is paid.</h2>
            <div className="mt-3 space-y-3 text-sm leading-relaxed text-muted-foreground">
              <p>
                {details.complimentary && details.callLabel
                  ? `We've received your complimentary order for a 90-day HR project plan covering ${formatAreaList(details.areaNames ?? [])}, including a ${details.callLabel} walkthrough call.`
                  : details.priceLabel && details.callLabel
                    ? `We've received your payment of ${details.priceLabel} for a 90-day HR project plan covering ${formatAreaList(details.areaNames ?? [])}, including a ${details.callLabel} walkthrough call.`
                    : "We've received your payment for a 90-day HR project plan and walkthrough call."}
              </p>
              <p>
                Next, pick a time for your call. We will prepare your plan before we meet and walk through it with you. The final plan is yours to keep after the call.
              </p>
              {details.complimentary ? null : <p>{PLAN_CREDIT_PAID}</p>}
              <p>{CONSULT_REFUND_POLICY}</p>
            </div>
            {details.booked ? (
              <div className="mt-4 space-y-2 text-sm leading-relaxed text-muted-foreground">
                <p className="font-medium text-forest">Your walkthrough is booked.</p>
                {details.bookingPath ? (
                  <Link href={details.bookingPath} className="text-forest underline-offset-4 hover:underline">
                    View booking details
                  </Link>
                ) : null}
              </div>
            ) : showBookCta ? (
              <Link
                href={details.bookingPath!}
                className={cn(buttonVariants(), "mt-4 inline-flex h-auto min-h-11 whitespace-normal px-5 py-2.5 font-semibold")}
              >
                {bookCtaLabel}
              </Link>
            ) : (
              <p className="mt-4 text-sm leading-relaxed">{PLAN_BOOKING_NOT_CONNECTED}</p>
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
        </div>
      ) : null}
    </div>
  );
}