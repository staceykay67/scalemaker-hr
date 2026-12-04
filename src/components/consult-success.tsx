"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { CONSULT_PRICE_LABEL } from "@/lib/consult-copy";
import { CONTACT_EMAIL } from "@/lib/site-contact";
import { cn } from "@/lib/utils";

type PaidDetails = {
  paid: boolean;
  assessmentId?: string;
  email?: string;
  customerName?: string;
  bookingUrl?: string;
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
        if (body.paid && body.bookingUrl && body.intakePath) {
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
        {status === "paid" ? "Payment confirmed" : "Confirming your payment"}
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

      {status === "paid" && details?.bookingUrl && details.intakePath ? (
        <ol className="mt-8 space-y-6">
          <li className="rounded-xl border bg-white p-5">
            <p className="text-sm font-medium text-sage">Step 1</p>
            <h2 className="mt-1 font-heading text-xl font-semibold text-forest">Payment confirmed</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Your {CONSULT_PRICE_LABEL} project-plan consult is paid
              {details.email ? ` for ${details.email}` : ""}. Next, book your Project Plan Review, then send the Business Profile.
            </p>
          </li>
          <li className="rounded-xl border bg-white p-5">
            <p className="text-sm font-medium text-sage">Step 2</p>
            <h2 className="mt-1 font-heading text-xl font-semibold text-forest">Book your Project Plan Review</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Use {details.customerName || "your name"} and {details.email || "the email on the receipt"} if the
              booking page does not fill them in.
            </p>
            <a
              href={details.bookingUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(buttonVariants(), "mt-4 inline-flex h-auto min-h-11 whitespace-normal px-5 py-2.5 font-semibold")}
              onClick={() => {
                if (!details.assessmentId) return;
                void fetch("/api/consult/booking", {
                  method: "POST",
                  headers: { "content-type": "application/json" },
                  body: JSON.stringify({ assessmentId: details.assessmentId }),
                });
              }}
            >
              Book your Project Plan Review
            </a>
          </li>
          <li className="rounded-xl border bg-white p-5">
            <p className="text-sm font-medium text-sage">Step 3</p>
            <h2 className="mt-1 font-heading text-xl font-semibold text-forest">Send the Business Profile</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              After you book, answer about 15 questions. It takes less than 10 minutes and does not ask for
              employee names or sensitive personal details.
            </p>
            <Link
              href={details.intakePath}
              className={cn(
                buttonVariants({ variant: "outline" }),
                "mt-4 inline-flex h-11 px-5 font-semibold"
              )}
            >
              Continue to the Business Profile
            </Link>
          </li>
        </ol>
      ) : null}
    </div>
  );
}
