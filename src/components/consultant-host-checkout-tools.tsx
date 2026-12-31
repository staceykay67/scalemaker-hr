"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { HostDiscountChoice } from "@/lib/consultant-host-discount";
import { hostDiscountLabel } from "@/lib/consultant-host-discount";

export type HostDiscountState =
  | { mode: "full" }
  | { mode: "percent"; percentOff: number }
  | { mode: "complimentary" };

export function ConsultantHostCheckoutTools({
  onSendLink,
  sending,
  sentTo,
  error,
}: {
  onSendLink: (discount: HostDiscountState) => Promise<void>;
  sending: boolean;
  sentTo: string | null;
  error: string | null;
}) {
  const [mode, setMode] = useState<"full" | "percent" | "complimentary">("full");
  const [percent, setPercent] = useState("10");

  function currentDiscount(): HostDiscountState {
    if (mode === "full") return { mode: "full" };
    if (mode === "complimentary") return { mode: "complimentary" };
    const n = Number(percent);
    return { mode: "percent", percentOff: Number.isFinite(n) ? n : 10 };
  }

  const preview: HostDiscountChoice = currentDiscount();

  return (
    <section
      aria-labelledby="host-checkout-tools"
      className="mt-6 space-y-4 rounded-xl border border-sage/40 bg-sage/5 p-5"
    >
      <h2 id="host-checkout-tools" className="font-heading text-lg font-semibold text-forest">
        Hosted checkout
      </h2>
      <fieldset className="space-y-3">
        <legend className="text-sm font-medium text-forest">Client discount</legend>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="radio"
            name="host-discount"
            checked={mode === "full"}
            onChange={() => setMode("full")}
          />
          Full price
        </label>
        <label className="flex flex-wrap items-center gap-2 text-sm">
          <input
            type="radio"
            name="host-discount"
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
                className="h-9 w-20"
                aria-label="Discount percent"
              />
              <span>%</span>
            </>
          ) : null}
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="radio"
            name="host-discount"
            checked={mode === "complimentary"}
            onChange={() => setMode("complimentary")}
          />
          Complimentary
        </label>
      </fieldset>
      <p className="text-sm text-muted-foreground">Selected: {hostDiscountLabel(preview)}</p>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      {sentTo ? (
        <p role="status" className="text-sm font-medium text-forest">
          Link sent to {sentTo}
        </p>
      ) : null}
      <Button
        type="button"
        variant="secondary"
        className="h-auto min-h-11 whitespace-normal px-5 py-2.5 font-semibold"
        disabled={sending}
        onClick={() => void onSendLink(currentDiscount())}
      >
        {sending ? "Sending checkout link…" : "Send checkout link to client"}
      </Button>
    </section>
  );
}