import type { AssessmentScores } from "@/lib/scoring";
import { BOOKING_URL } from "@/lib/site-contact";

export const CONSULT_PRICE_LABEL = "$249";
export const CONSULT_BUTTON_LABEL = "Get your 90-day plan and walkthrough";
export const CONSULT_PRODUCT = "plan-b-consult";
export const CONSULT_SITE_ORIGIN = "https://scalemakerhr.com";

/**
 * DRAFT — Stacey still needs to confirm this wording before it is treated as final policy.
 * This is the only customer-facing copy for the refund and reschedule rule. Edit it here.
 */
export const CONSULT_REFUND_POLICY =
  "Full refund or reschedule up to 24 hours before your call. No refunds once your plan has been delivered.";

export const CONSULT_CREDIT_NOTE =
  "The fee is fully credited toward a People Systems Diagnostic (audit) bought within 30 days.";

export function consultGapNames(scores: AssessmentScores): string[] {
  if (!scores.overallAvailable) return [];
  return scores.areasWorthExploring.slice(0, 2).map((area) => area.name);
}

export function consultOfferCopy(gapNames: string[]): { heading: string; body: string } {
  if (gapNames.length >= 2) {
    return {
      heading: `Your two biggest gaps are ${gapNames[0]} and ${gapNames[1]}.`,
      body: "The report above is yours to keep. If you want a 90-day plan for those areas, in project format, plus a walkthrough call, you can book a paid project-plan consult.",
    };
  }
  if (gapNames.length === 1) {
    return {
      heading: `Your biggest gap is ${gapNames[0]}.`,
      body: "The report above is yours to keep. If you want a 90-day plan for that area, in project format, plus a walkthrough call, you can book a paid project-plan consult.",
    };
  }
  return {
    heading: "A 90-day plan for the areas that need attention.",
    body: "The report above is yours to keep. If you want a 90-day plan, in project format, plus a walkthrough call, you can book a paid project-plan consult.",
  };
}

export function consultStartUrl(input?: {
  assessmentId?: string;
  email?: string;
  name?: string;
  origin?: string;
}): string {
  const origin = (input?.origin ?? CONSULT_SITE_ORIGIN).replace(/\/$/, "");
  const url = new URL("/assessment/consult", origin);
  const assessmentId = input?.assessmentId?.trim();
  if (assessmentId) url.searchParams.set("assessmentId", assessmentId);
  const hash = new URLSearchParams();
  const email = input?.email?.trim();
  const name = input?.name?.trim();
  if (email) hash.set("email", email);
  if (name) hash.set("name", name);
  const fragment = hash.toString();
  if (fragment) url.hash = fragment;
  return url.toString();
}

export function readConsultHash(hash: string): { email: string; name: string } {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  return {
    email: params.get("email")?.trim() ?? "",
    name: params.get("name")?.trim() ?? "",
  };
}

/** Adds name and email when the booking URL can carry them. Google may ignore unknown params. */
export function bookingUrlWithGuest(input: { name?: string; email?: string; url?: string }): string {
  const url = new URL(input.url?.trim() || BOOKING_URL);
  const name = input.name?.trim();
  const email = input.email?.trim();
  if (name) url.searchParams.set("name", name);
  if (email) url.searchParams.set("email", email);
  return url.toString();
}

export function intakePathFor(assessmentId: string): string {
  return `/assessment/consult/intake?assessmentId=${encodeURIComponent(assessmentId)}`;
}
