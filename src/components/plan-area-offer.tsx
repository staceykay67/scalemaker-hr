"use client";

import type { MouseEvent } from "react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { CONSULT_REFUND_POLICY } from "@/lib/consult-copy";
import {
  PLAN_BADGE,
  PLAN_BADGE_HELP,
  PLAN_CHOOSER_HEADING,
  PLAN_CHOOSER_HELPER,
  PLAN_CREDIT_PAY,
  PLAN_MAX_NOTICE,
  PLAN_NEED_TWO,
  PLAN_OFFER_BODY,
  PLAN_OFFER_DETAIL,
  PLAN_OFFER_HEADING,
  PLAN_QUESTIONS_BEFORE,
  PLAN_RATE_LINE,
  quotePlanAreas,
} from "@/lib/plan-pricing";
import { cn } from "@/lib/utils";

export type PlanAreaChoice = {
  id: string;
  name: string;
  percent: number | null;
  recommended: boolean;
};

export function PlanAreaOffer({
  areas,
  selected,
  notice,
  assessmentId,
  email,
  name,
  onToggle,
  onContinue,
}: {
  areas: PlanAreaChoice[];
  selected: string[];
  notice: string;
  assessmentId: string;
  email: string;
  name: string;
  onToggle: (id: string) => void;
  onContinue?: (event: MouseEvent<HTMLAnchorElement>) => void;
}) {
  const quoted = quotePlanAreas(selected);
  const params = new URLSearchParams();
  if (assessmentId) params.set("assessmentId", assessmentId);
  if (quoted.ok) params.set("areas", quoted.quote.areas.join(","));
  const hash = new URLSearchParams();
  if (email) hash.set("email", email);
  if (name) hash.set("name", name);
  const href = `/assessment/consult?${params.toString()}${hash.toString() ? `#${hash.toString()}` : ""}`;

  return (
    <Card className="mt-10">
      <CardHeader>
        <CardTitle className="text-xl font-semibold text-forest">{PLAN_OFFER_HEADING}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 text-sm leading-relaxed text-muted-foreground">
        <p>{PLAN_OFFER_BODY}</p>
        <p>{PLAN_OFFER_DETAIL}</p>
        <div>
          <h2 className="font-heading text-lg font-semibold text-forest">{PLAN_CHOOSER_HEADING}</h2>
          <p className="mt-1">{PLAN_CHOOSER_HELPER}</p>
        </div>
        <ul className="space-y-3">
          {areas.map((area) => {
            const checked = selected.includes(area.id);
            return (
              <li key={area.id} className="rounded-lg border bg-white px-3 py-3">
                <label className="flex cursor-pointer items-start gap-3">
                  <Checkbox
                    checked={checked}
                    onCheckedChange={() => onToggle(area.id)}
                    className="mt-0.5"
                    aria-label={area.name}
                  />
                  <span>
                    <span className="font-medium text-foreground">
                      {area.name}
                      {area.percent !== null ? ` ${area.percent}%` : ""}
                    </span>
                    {area.recommended ? (
                      <span className="mt-1 block text-xs font-semibold text-forest">{PLAN_BADGE}</span>
                    ) : null}
                  </span>
                </label>
                {area.recommended ? <p className="mt-2 pl-7 text-xs">{PLAN_BADGE_HELP}</p> : null}
              </li>
            );
          })}
        </ul>
        {notice ? (
          <p role="status" className="rounded-lg border border-sage/40 bg-white px-4 py-3 text-foreground">
            {notice}
          </p>
        ) : null}
        {quoted.ok ? (
          <p className="text-base font-semibold text-forest">{quoted.quote.totalLine}</p>
        ) : (
          <p role="status">{selected.length < 2 ? PLAN_NEED_TWO : PLAN_MAX_NOTICE}</p>
        )}
        <p>{PLAN_RATE_LINE}</p>
        <p>{PLAN_CREDIT_PAY}</p>
        <p>{CONSULT_REFUND_POLICY}</p>
        {quoted.ok ? (
          <Link
            href={href}
            onClick={onContinue}
            className={cn(buttonVariants(), "inline-flex h-auto min-h-11 whitespace-normal px-5 py-2.5 font-semibold")}
          >
            {quoted.quote.buttonLabel}
          </Link>
        ) : (
          <button
            type="button"
            disabled
            className={cn(buttonVariants(), "inline-flex h-auto min-h-11 whitespace-normal px-5 py-2.5 font-semibold opacity-50")}
          >
            Continue to payment
          </button>
        )}
        <p>{PLAN_QUESTIONS_BEFORE}</p>
      </CardContent>
    </Card>
  );
}
