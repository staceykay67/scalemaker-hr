"use client";

import type { MouseEvent } from "react";
import { PlanAreaOffer, type PlanAreaChoice } from "@/components/plan-area-offer";
import {
  MULTI_COMPANY_COMPANY_AREAS_HEADING,
  MULTI_COMPANY_COMPANY_AREAS_HELPER,
  MULTI_COMPANY_SHARED_AREAS_HEADING,
  MULTI_COMPANY_SHARED_AREAS_HELPER,
  MULTI_COMPANY_TWO_PLAN_NOTE,
  encodeCompanyAreasParam,
  planTrackCompanies,
  quoteMultiCompanyPlan,
} from "@/lib/multi-company-plan";
import type { MultiCompanyRoutingResult } from "@/lib/multi-company-routing";
import type { AssessmentCompany } from "@/lib/multi-company-data";
import { CONSULT_REFUND_POLICY } from "@/lib/consult-copy";
import {
  PLAN_CREDIT_PAY,
  PLAN_OFFER_BODY,
  PLAN_OFFER_DETAIL,
  PLAN_OFFER_HEADING,
  PLAN_QUESTIONS_BEFORE,
  PLAN_RATE_LINE,
} from "@/lib/plan-pricing";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import Link from "next/link";

export function MultiCompanyPlanAreaOffer({
  companies,
  routing,
  groupId,
  sharedAreas,
  companyAreas,
  sharedChoices,
  companyChoices,
  notices,
  assessmentId,
  email,
  name,
  onToggleShared,
  onToggleCompany,
  onContinue,
}: {
  companies: AssessmentCompany[];
  routing: MultiCompanyRoutingResult;
  groupId: string;
  sharedAreas: string[];
  companyAreas: Record<string, string[]>;
  sharedChoices: PlanAreaChoice[];
  companyChoices: Record<string, PlanAreaChoice[]>;
  notices: { shared: string; companies: Record<string, string> };
  assessmentId: string;
  email: string;
  name: string;
  onToggleShared: (id: string) => void;
  onToggleCompany: (companyIndex: number, id: string) => void;
  onContinue?: (event: MouseEvent<HTMLAnchorElement>) => void;
}) {
  const tracks = planTrackCompanies(companies, routing);
  const quoted = quoteMultiCompanyPlan({
    sharedAreas: sharedAreas,
    companyAreas,
    routing,
    companies,
    groupId,
  });

  const params = new URLSearchParams();
  if (assessmentId) params.set("assessmentId", assessmentId);
  if (quoted.ok) {
    params.set("areas", quoted.quote.sharedAreas.join(","));
    params.set("groupId", groupId);
    params.set("planCount", String(routing.planCount));
    const encoded = encodeCompanyAreasParam(quoted.quote.companyAreas);
    if (encoded) params.set("companyAreas", encoded);
  }
  const hash = new URLSearchParams();
  if (email) hash.set("email", email);
  if (name) hash.set("name", name);
  const checkoutHref = `/assessment/consult?${params.toString()}${hash.toString() ? `#${hash.toString()}` : ""}`;

  return (
    <div className="mt-10 space-y-6 rounded-xl border bg-white p-5 sm:p-6">
      <div className="space-y-3 text-sm leading-relaxed text-muted-foreground">
        <h2 className="font-heading text-xl font-semibold text-forest">{PLAN_OFFER_HEADING}</h2>
        <p>{PLAN_OFFER_BODY}</p>
        <p>{PLAN_OFFER_DETAIL}</p>
      </div>
      {routing.planCount === 2 ? (
        <p className="rounded-lg border border-sage/40 bg-white px-4 py-3 text-sm leading-relaxed text-foreground">
          {MULTI_COMPANY_TWO_PLAN_NOTE}
        </p>
      ) : null}

      <PlanAreaOffer
        areas={sharedChoices}
        selected={sharedAreas}
        notice={notices.shared}
        assessmentId={assessmentId}
        email={email}
        name={name}
        heading={MULTI_COMPANY_SHARED_AREAS_HEADING}
        helper={MULTI_COMPANY_SHARED_AREAS_HELPER}
        onToggle={onToggleShared}
        hideCheckoutLink
        variant="areas-only"
      />

      {routing.planCount === 2
        ? tracks
            .filter((track) => track.companyIndex !== routing.mainCompanyIndex)
            .map((track) => (
              <PlanAreaOffer
                key={track.companyIndex}
                areas={companyChoices[String(track.companyIndex)] ?? []}
                selected={companyAreas[String(track.companyIndex)] ?? []}
                notice={notices.companies[String(track.companyIndex)] ?? ""}
                assessmentId={assessmentId}
                email={email}
                name={name}
                heading={`${MULTI_COMPANY_COMPANY_AREAS_HEADING}: ${track.name}`}
                helper={MULTI_COMPANY_COMPANY_AREAS_HELPER}
                onToggle={(id) => onToggleCompany(track.companyIndex, id)}
                hideCheckoutLink
                variant="areas-only"
              />
            ))
        : null}

      {quoted.ok ? (
        <p className="text-base font-semibold text-forest">{quoted.quote.totalLine}</p>
      ) : (
        <p role="status" className="text-sm text-muted-foreground">
          {quoted.error}
        </p>
      )}
      <p>{PLAN_RATE_LINE}</p>
      <p>{PLAN_CREDIT_PAY}</p>
      <p>{CONSULT_REFUND_POLICY}</p>

      {quoted.ok ? (
        <Link
          href={checkoutHref}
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
    </div>
  );
}