"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ConsultantHostBanner } from "@/components/consultant-host-banner";
import {
  ConsultantHostCheckoutPanel,
  type HostDiscountState,
} from "@/components/consultant-host-checkout-panel";
import { CONSULT_REFUND_POLICY, readConsultHash } from "@/lib/consult-copy";
import {
  PLAN_CREDIT_PAY,
  PLAN_OFFER_DETAIL,
  PLAN_OFFER_HEADING,
  PLAN_RATE_LINE,
  quotePlanAreas,
} from "@/lib/plan-pricing";
import { loadConsultContext, saveConsultContext } from "@/lib/consult-browser";
import { loadPromoCode } from "@/lib/promo-code-browser";
import { promoCodeCheckoutNote } from "@/lib/promo-code";
import { isAssessmentId } from "@/lib/consult-intake";
import { decodeCompanyAreasParam } from "@/lib/multi-company-plan";
import { loadResults } from "@/lib/storage";

export function ConsultCheckout({
  initialAssessmentId = "",
  initialAreas = "",
  initialGroupId = "",
  initialCompanyAreas = "",
  canceled = false,
  hostMode = false,
}: {
  initialAssessmentId?: string;
  initialAreas?: string;
  initialGroupId?: string;
  initialCompanyAreas?: string;
  canceled?: boolean;
  hostMode?: boolean;
}) {
  const [assessmentId, setAssessmentId] = useState(initialAssessmentId);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState<"idle" | "sending" | "error">("idle");
  const [error, setError] = useState("");
  const [promoCode, setPromoCode] = useState<string | null>(null);
  const [hostDiscount, setHostDiscount] = useState<HostDiscountState>({ mode: "full" });
  const [sendStatus, setSendStatus] = useState<"idle" | "sending">("idle");
  const [finishStatus, setFinishStatus] = useState<"idle" | "finishing">("idle");
  const [hostError, setHostError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  useEffect(() => {
    const record = loadResults();
    const context = loadConsultContext();
    const hash = readConsultHash(window.location.hash);
    const recordId = record?.submissionId?.trim() ?? "";
    const nextId = initialAssessmentId || recordId || context?.assessmentId || "";
    const sameAssessment = !nextId || !recordId || nextId === recordId;
    const recordName = sameAssessment
      ? `${record?.contact.firstName ?? ""} ${record?.contact.lastName ?? ""}`.trim()
      : "";
    const recordEmail = sameAssessment ? record?.contact.email?.trim() ?? "" : "";
    setAssessmentId(nextId);
    setEmail(hash.email || recordEmail || context?.email || "");
    setName(hash.name || recordName || context?.name || "");
    setPromoCode(loadPromoCode());
    setReady(true);
  }, [initialAssessmentId, initialAreas]);

  function checkoutPayload(hostDiscountChoice?: HostDiscountState) {
    const record = loadResults();
    const multiCompany =
      record?.multiCompany.runsMultipleCompanies === "yes" && !record.multiCompany.tooManyCompanies
        ? record.multiCompany
        : undefined;
    const companyAreas = decodeCompanyAreasParam(initialCompanyAreas);
    return {
      assessmentId,
      email,
      name,
      areas: initialAreas.split(",").filter(Boolean),
      sharedAreas: initialAreas.split(",").filter(Boolean),
      groupId: initialGroupId || multiCompany?.groupId || undefined,
      companyAreas: Object.keys(companyAreas).length ? companyAreas : undefined,
      multiCompany,
      promoCode: hostMode ? undefined : promoCode ?? undefined,
      hostDiscount: hostMode ? hostDiscountChoice ?? hostDiscount : undefined,
    };
  }

  async function openCheckout(discount: HostDiscountState) {
    setHostDiscount(discount);
    setStatus("sending");
    setError("");
    setHostError(null);
    saveConsultContext({ assessmentId, email, name });
    try {
      const response = await fetch("/api/consult/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(checkoutPayload(discount)),
      });
      const body = (await response.json()) as {
        ok?: boolean;
        url?: string;
        error?: string;
        alreadyPaid?: boolean;
        next?: string;
      };
      if (body.alreadyPaid && body.next) {
        window.location.href = body.next;
        return;
      }
      if (!response.ok || !body.url) {
        setStatus("error");
        const message = body.error || "We couldn't start checkout. Please try again.";
        setHostError(message);
        setError(message);
        return;
      }
      window.location.href = body.url;
    } catch {
      setStatus("error");
      setHostError("We couldn't start checkout. Please try again.");
      setError("We couldn't start checkout. Please try again.");
    }
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await openCheckout(hostDiscount);
  }

  async function onSendLink(discount: HostDiscountState) {
    setHostDiscount(discount);
    setSendStatus("sending");
    setHostError(null);
    setSentTo(null);
    saveConsultContext({ assessmentId, email, name });
    try {
      const response = await fetch("/api/consult/checkout/send-link", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(checkoutPayload(discount)),
      });
      const body = (await response.json()) as {
        ok?: boolean;
        error?: string;
        sentTo?: string;
        alreadyPaid?: boolean;
        next?: string;
      };
      if (body.alreadyPaid && body.next) {
        window.location.href = body.next;
        return;
      }
      if (!response.ok) {
        setHostError(body.error || "We could not send the checkout link.");
        setSendStatus("idle");
        return;
      }
      setSentTo(body.sentTo || email);
      setSendStatus("idle");
    } catch {
      setHostError("We could not send the checkout link.");
      setSendStatus("idle");
    }
  }

  async function onFinishComplimentary() {
    const discount: HostDiscountState = { mode: "complimentary" };
    setHostDiscount(discount);
    setFinishStatus("finishing");
    setHostError(null);
    saveConsultContext({ assessmentId, email, name });
    try {
      const response = await fetch("/api/consult/checkout/finish-complimentary", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(checkoutPayload(discount)),
      });
      const body = (await response.json()) as {
        ok?: boolean;
        error?: string;
        next?: string;
        alreadyPaid?: boolean;
      };
      if (!response.ok || !body.next) {
        setHostError(body.error || "We could not finish this complimentary order.");
        setFinishStatus("idle");
        return;
      }
      window.location.href = body.next;
    } catch {
      setHostError("We could not finish this complimentary order.");
      setFinishStatus("idle");
    }
  }

  if (!ready) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-sm text-muted-foreground">
        Preparing checkout…
      </div>
    );
  }

  const quoted = quotePlanAreas(initialAreas);

  return (
    <>
      {hostMode ? <ConsultantHostBanner showEndSession step="checkout" /> : null}
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
        <p className="text-sm font-medium text-sage">Project Plan Review</p>
        <h1 className="mt-2 font-heading text-3xl font-bold text-forest">{PLAN_OFFER_HEADING}</h1>
        {quoted.ok ? (
          <div className="mt-4 space-y-3 text-sm leading-relaxed text-muted-foreground">
            <p>{quoted.quote.areaNames.join(", ")}</p>
            <p className="text-base font-semibold text-forest">{quoted.quote.totalLine}</p>
            <p className="font-heading text-3xl font-bold text-forest">{quoted.quote.priceLabel}</p>
          </div>
        ) : (
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">{quoted.error}</p>
        )}
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{PLAN_OFFER_DETAIL}</p>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{PLAN_RATE_LINE}</p>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{PLAN_CREDIT_PAY}</p>

        {canceled ? (
          <p
            className="mt-6 rounded-lg border border-sage/40 bg-white px-4 py-3 text-sm leading-relaxed"
            role="status"
          >
            Checkout was canceled. You have not been charged.
          </p>
        ) : null}

        {!hostMode && promoCode && promoCodeCheckoutNote(promoCode) ? (
          <p
            className="mt-6 rounded-lg border border-sage/40 bg-sage/5 px-4 py-3 text-sm leading-relaxed text-forest"
            role="status"
          >
            {promoCodeCheckoutNote(promoCode)}
          </p>
        ) : null}

        {!isAssessmentId(assessmentId) || !quoted.ok ? (
          <div className="mt-8 rounded-xl border bg-white p-5 text-sm leading-relaxed">
            <p>
              Start from your assessment results and choose 2 to 4 areas so this plan stays tied to
              your scores.
            </p>
            <Link
              href="/assessment/results"
              className="mt-3 inline-block font-semibold text-forest underline-offset-4 hover:underline"
            >
              Back to your results
            </Link>
          </div>
        ) : hostMode ? (
          <>
            <ConsultantHostCheckoutPanel
              name={name}
              email={email}
              onNameChange={setName}
              onEmailChange={setEmail}
              quote={quoted.quote}
              onSendLink={onSendLink}
              onFinishComplimentary={onFinishComplimentary}
              onOpenCheckout={openCheckout}
              sending={sendStatus === "sending"}
              finishing={finishStatus === "finishing"}
              opening={status === "sending"}
              sentTo={sentTo}
              sentName={name}
              error={hostError}
            />
            <section
              aria-labelledby="refund-policy-host"
              className="mt-8 rounded-xl border bg-white p-5 text-base leading-relaxed"
            >
              <h2 id="refund-policy-host" className="font-heading text-xl font-semibold text-forest">
                Refund and reschedule policy
              </h2>
              <p className="mt-3">{CONSULT_REFUND_POLICY}</p>
            </section>
          </>
        ) : (
          <form onSubmit={onSubmit} className="mt-8 space-y-6">
            <section aria-labelledby="refund-policy" className="rounded-xl border bg-white p-5">
              <h2 id="refund-policy" className="font-heading text-xl font-semibold text-forest">
                Refund and reschedule policy
              </h2>
              <p className="mt-3 text-sm leading-relaxed">{CONSULT_REFUND_POLICY}</p>
            </section>

            <label className="block space-y-2 text-sm font-medium">
              Name for the walkthrough
              <Input
                value={name}
                onChange={(event) => setName(event.target.value)}
                autoComplete="name"
                className="h-11"
                required
              />
            </label>
            <label className="block space-y-2 text-sm font-medium">
              Email for the receipt
              <Input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
                className="h-11"
                required
              />
            </label>

            {error ? (
              <p
                role="alert"
                className="rounded-lg border border-destructive/30 bg-white px-4 py-3 text-sm text-destructive"
              >
                {error}
              </p>
            ) : null}

            <Button
              type="submit"
              className="h-auto min-h-11 whitespace-normal px-5 py-2.5 font-semibold"
              disabled={status === "sending" || !quoted.ok}
            >
              {status === "sending"
                ? "Opening secure checkout…"
                : quoted.ok
                  ? quoted.quote.buttonLabel
                  : "Continue to payment"}
            </Button>
          </form>
        )}
      </div>
    </>
  );
}