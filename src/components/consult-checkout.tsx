"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  CONSULT_BUTTON_LABEL,
  CONSULT_CREDIT_NOTE,
  CONSULT_PRICE_LABEL,
  CONSULT_REFUND_POLICY,
  readConsultHash,
} from "@/lib/consult-copy";
import { loadConsultContext, saveConsultContext } from "@/lib/consult-browser";
import { isAssessmentId } from "@/lib/consult-intake";
import { loadResults } from "@/lib/storage";

export function ConsultCheckout({
  initialAssessmentId = "",
  canceled = false,
}: {
  initialAssessmentId?: string;
  canceled?: boolean;
}) {
  const [assessmentId, setAssessmentId] = useState(initialAssessmentId);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState<"idle" | "sending" | "error">("idle");
  const [error, setError] = useState("");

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
    setReady(true);
  }, [initialAssessmentId]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("sending");
    setError("");
    saveConsultContext({ assessmentId, email, name });
    try {
      const response = await fetch("/api/consult/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ assessmentId, email, name }),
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
        setError(body.error || "We couldn't start checkout. Please try again.");
        return;
      }
      window.location.href = body.url;
    } catch {
      setStatus("error");
      setError("We couldn't start checkout. Please try again.");
    }
  }

  if (!ready) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-sm text-muted-foreground">
        Preparing checkout…
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
      <p className="text-sm font-medium text-sage">Project-plan consult</p>
      <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <h1 className="font-heading text-3xl font-bold text-forest">{CONSULT_BUTTON_LABEL}</h1>
        <p className="font-heading text-3xl font-bold text-forest">{CONSULT_PRICE_LABEL}</p>
      </div>
      <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
        A 90-day plan for your two biggest gaps, in project format, plus a Project Plan Review.
        You pay on Stripe&apos;s secure page. The plan and the Project Plan Review come after you book.
      </p>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{CONSULT_CREDIT_NOTE}</p>

      {canceled ? (
        <p className="mt-6 rounded-lg border border-sage/40 bg-white px-4 py-3 text-sm leading-relaxed" role="status">
          Checkout was canceled. You have not been charged.
        </p>
      ) : null}

      {!isAssessmentId(assessmentId) ? (
        <div className="mt-8 rounded-xl border bg-white p-5 text-sm leading-relaxed">
          <p>Start from your assessment results so this consult stays tied to your scores.</p>
          <Link href="/assessment/results" className="mt-3 inline-block font-semibold text-forest underline-offset-4 hover:underline">
            Back to your results
          </Link>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="mt-8 space-y-6">
          <section
            aria-labelledby="refund-policy"
            className="rounded-xl border bg-white p-5"
          >
            <h2 id="refund-policy" className="font-heading text-xl font-semibold text-forest">
              Refund and reschedule policy
            </h2>
            <p className="mt-3 text-sm leading-relaxed">{CONSULT_REFUND_POLICY}</p>
          </section>

          <label className="block space-y-2 text-sm font-medium">
            Name for the Project Plan Review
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
            <p role="alert" className="rounded-lg border border-destructive/30 bg-white px-4 py-3 text-sm text-destructive">
              {error}
            </p>
          ) : null}

          <Button type="submit" className="h-auto min-h-11 whitespace-normal px-5 py-2.5 font-semibold" disabled={status === "sending"}>
            {status === "sending" ? "Opening secure checkout…" : CONSULT_BUTTON_LABEL}
          </Button>
        </form>
      )}
    </div>
  );
}
