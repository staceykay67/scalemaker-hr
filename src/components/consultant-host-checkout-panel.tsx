"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  hostDiscountLabel,
  type HostDiscountChoice,
} from "@/lib/consultant-host-discount";
import {
  hostCheckoutClientReady,
  hostCheckoutSendSummary,
} from "@/lib/host-checkout-summary";
import type { PlanQuote } from "@/lib/plan-pricing";

export type HostDiscountState = HostDiscountChoice;

export function ConsultantHostCheckoutPanel({
  name,
  email,
  onNameChange,
  onEmailChange,
  quote,
  onSendLink,
  onFinishComplimentary,
  onOpenCheckout,
  sending,
  finishing,
  opening,
  sentTo,
  sentName,
  error,
}: {
  name: string;
  email: string;
  onNameChange: (value: string) => void;
  onEmailChange: (value: string) => void;
  quote: PlanQuote;
  onSendLink: (discount: HostDiscountState) => Promise<void>;
  onFinishComplimentary: () => Promise<void>;
  onOpenCheckout: (discount: HostDiscountState) => Promise<void>;
  sending: boolean;
  finishing: boolean;
  opening: boolean;
  sentTo: string | null;
  sentName: string | null;
  error: string | null;
}) {
  const [mode, setMode] = useState<"full" | "percent" | "complimentary">("full");
  const [percent, setPercent] = useState("25");

  function currentDiscount(): HostDiscountState {
    if (mode === "full") return { mode: "full" };
    if (mode === "complimentary") return { mode: "complimentary" };
    const n = Number(percent);
    return { mode: "percent", percentOff: Number.isFinite(n) ? n : 25 };
  }

  const discount = currentDiscount();
  const ready = hostCheckoutClientReady(name, email);
  const summary = hostCheckoutSendSummary(name, quote, discount);
  const busy = sending || finishing || opening;
  const complimentary = discount.mode === "complimentary";
  const displayName = sentName?.trim() || name.trim().split(/\s+/)[0] || "Your client";

  return (
    <section
      aria-labelledby="host-checkout-steps"
      className="mt-8 space-y-8 rounded-xl border-2 border-sage/50 bg-white p-6"
    >
      <h2 id="host-checkout-steps" className="font-heading text-2xl font-bold text-forest">
        Checkout for your client
      </h2>

      <div className="space-y-3">
        <p className="text-lg font-semibold text-forest">Step 1. Client name and email</p>
        <label className="block space-y-2 text-base font-medium">
          Name for the walkthrough
          <Input
            value={name}
            onChange={(event) => onNameChange(event.target.value)}
            autoComplete="name"
            className="h-12 text-lg"
            required
          />
        </label>
        <label className="block space-y-2 text-base font-medium">
          Email for the receipt and checkout link
          <Input
            type="email"
            value={email}
            onChange={(event) => onEmailChange(event.target.value)}
            autoComplete="email"
            className="h-12 text-lg"
            required
          />
        </label>
        {!ready ? (
          <p className="text-base text-muted-foreground" role="status">
            Enter the client&apos;s name and a valid email address to continue.
          </p>
        ) : null}
      </div>

      <div className="space-y-3">
        <p className="text-lg font-semibold text-forest">Step 2. Choose the price</p>
        <fieldset className="space-y-3 text-lg">
          <legend className="sr-only">Client discount</legend>
          <label className="flex min-h-11 cursor-pointer items-center gap-3">
            <input
              type="radio"
              name="host-discount"
              className="h-5 w-5"
              checked={mode === "full"}
              onChange={() => setMode("full")}
            />
            Full price ({quote.priceLabel})
          </label>
          <label className="flex min-h-11 flex-wrap cursor-pointer items-center gap-3">
            <input
              type="radio"
              name="host-discount"
              className="h-5 w-5"
              checked={mode === "percent"}
              onChange={() => setMode("percent")}
            />
            <span>Percent off</span>
            {mode === "percent" ? (
              <>
                <Input
                  type="number"
                  min={1}
                  max={99}
                  value={percent}
                  onChange={(e) => setPercent(e.target.value)}
                  className="h-12 w-24 text-lg"
                  aria-label="Discount percent"
                />
                <span>%</span>
              </>
            ) : null}
          </label>
          <label className="flex min-h-11 cursor-pointer items-center gap-3">
            <input
              type="radio"
              name="host-discount"
              className="h-5 w-5"
              checked={mode === "complimentary"}
              onChange={() => setMode("complimentary")}
            />
            Complimentary
          </label>
        </fieldset>
        <p className="text-base text-muted-foreground">Selected: {hostDiscountLabel(discount)}</p>
      </div>

      <div className="space-y-4">
        <p className="text-lg font-semibold text-forest">Step 3. Send or finish</p>
        {ready ? (
          <p className="rounded-lg border border-sage/40 bg-sage/5 px-4 py-3 text-lg leading-relaxed text-forest">
            {summary}
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="text-lg text-destructive">
            {error}
          </p>
        ) : null}
        {sentTo ? (
          <p role="status" className="text-xl font-semibold text-green-800">
            Sent! {displayName} will get an email in a minute.
          </p>
        ) : null}
        {complimentary ? (
          <Button
            type="button"
            className="h-auto min-h-14 w-full whitespace-normal px-6 py-4 text-lg font-semibold"
            disabled={!ready || busy}
            onClick={() => void onFinishComplimentary()}
          >
            {finishing ? "Finishing…" : "Finish for client (complimentary)"}
          </Button>
        ) : (
          <Button
            type="button"
            className="h-auto min-h-14 w-full whitespace-normal px-6 py-4 text-lg font-semibold"
            disabled={!ready || busy}
            onClick={() => void onSendLink(discount)}
          >
            {sending ? "Sending checkout link…" : "Send checkout link to client"}
          </Button>
        )}
        <Button
          type="button"
          variant="outline"
          className="h-auto min-h-12 w-full whitespace-normal border-forest/40 px-6 py-3 text-base font-semibold"
          disabled={!ready || busy || complimentary}
          onClick={() => void onOpenCheckout(discount)}
        >
          {opening ? "Opening checkout…" : "Open checkout on this computer"}
        </Button>
      </div>
    </section>
  );
}