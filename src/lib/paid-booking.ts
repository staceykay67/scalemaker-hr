import type { ConsultRecord } from "@/lib/consult-store";
import { CONSULT_SITE_ORIGIN } from "@/lib/consult-copy";

/**
 * Relative path to the site-owned booking page for a paid consult.
 */
export function consultBookingPath(input: {
  sessionId?: string | null;
  assessmentId?: string | null;
}): string | null {
  const sessionId = input.sessionId?.trim();
  if (sessionId) {
    return `/assessment/consult/book?session_id=${encodeURIComponent(sessionId)}`;
  }
  const assessmentId = input.assessmentId?.trim();
  if (assessmentId) {
    return `/assessment/consult/book?assessmentId=${encodeURIComponent(assessmentId)}`;
  }
  return null;
}

export function consultBookingUrl(input: {
  origin?: string;
  sessionId?: string | null;
  assessmentId?: string | null;
}): string | null {
  const path = consultBookingPath(input);
  if (!path) return null;
  const origin = (input.origin ?? CONSULT_SITE_ORIGIN).replace(/\/$/, "");
  return `${origin}${path}`;
}

export function consultBookingLinkForRecord(
  record: ConsultRecord,
  origin?: string
): string | null {
  if (!record.paidAt) return null;
  return consultBookingUrl({
    origin,
    sessionId: record.stripeSessionId,
    assessmentId: record.assessmentId,
  });
}