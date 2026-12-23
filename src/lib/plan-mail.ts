import { CONSULT_REFUND_POLICY, CONSULT_SITE_ORIGIN } from "@/lib/consult-copy";
import { PLAN_DOC_INTERNAL_LABEL } from "@/lib/consult-plan-doc-format";
import type { IntakeAnswers } from "@/lib/consult-intake";
import { staceyUnreadableWebsiteFlagLine, type UnreadableWebsite } from "@/lib/consult-unreadable-website";
import { staceyPlanWebsiteLine } from "@/lib/consult-website-intake";
import type { ConsultRecord } from "@/lib/consult-store";
import { isGoogleCalendarConnected } from "@/lib/google-calendar-client";
import {
  PLAN_BOOKING_NOT_CONNECTED,
  PLAN_CREDIT_PAID,
  PLAN_QUESTIONS_AFTER,
  paymentReceivedLineForAmount,
  quotePlanAreas,
} from "@/lib/plan-pricing";
import { consultBookingUrl } from "@/lib/paid-booking";
import { RESULTS_FROM, RESULTS_REPLY_TO } from "@/lib/results-email";
import { sendResendEmail } from "@/lib/resend";
import { CONTACT_EMAIL } from "@/lib/site-contact";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function clientPlanConfirmation(
  record: ConsultRecord,
  options?: { origin?: string; calendarConnected?: boolean }
): Promise<{
  to: string[];
  subject: string;
  text: string;
  html: string;
} | null> {
  const email = record.email.trim();
  if (!email) return null;
  const quoted = quotePlanAreas(record.selectedAreas);
  const name = record.customerName.trim() || "there";
  const connected =
    options?.calendarConnected ?? (await isGoogleCalendarConnected());
  const bookingUrl =
    record.bookedAt || !connected
      ? null
      : consultBookingUrl({
          origin: options?.origin ?? CONSULT_SITE_ORIGIN,
          sessionId: record.stripeSessionId,
          assessmentId: record.assessmentId,
        });
  const bookingLine = record.bookedAt
    ? "Your walkthrough time is confirmed on the booking page in your confirmation email."
    : bookingUrl
      ? `${quoted.ok ? quoted.quote.bookLabel : "Book your walkthrough"}: ${bookingUrl}`
      : PLAN_BOOKING_NOT_CONNECTED;
  const amountPaid = record.amountCents;
  const paymentLine = quoted.ok
    ? paymentReceivedLineForAmount(quoted.quote, amountPaid)
    : amountPaid === 0
      ? "We've received your complimentary order for a 90-day HR project plan and walkthrough call."
      : "We've received your payment for a 90-day HR project plan and walkthrough call.";
  const creditLine = amountPaid === 0 ? null : PLAN_CREDIT_PAID;
  const text = [
    `Hello ${name},`,
    "",
    "Thank you. Your plan is paid.",
    "",
    paymentLine,
    "",
    "Next, pick a time for your call. We will prepare your plan before we meet and walk through it with you. The final plan is yours to keep after the call.",
    "",
    ...(creditLine ? [creditLine, ""] : []),
    "",
    CONSULT_REFUND_POLICY,
    "",
    bookingLine,
    "",
    PLAN_QUESTIONS_AFTER,
  ].join("\n");

  const html = `<!DOCTYPE html>
<html lang="en"><body style="margin:0;background:#f6f4ef;color:#1c1c1c;font-family:Georgia,serif;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6f4ef;padding:24px 12px;"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #e4e0d8;border-radius:12px;">
<tr><td style="background:#0b422c;color:#ffffff;padding:20px 24px;font-family:Arial,sans-serif;font-size:14px;letter-spacing:0.04em;">SCALEMAKER HR</td></tr>
<tr><td style="padding:24px;font-size:16px;line-height:1.5;">
<p style="font-weight:700;color:#0b422c;">Thank you. Your plan is paid.</p>
<p>${escapeHtml(paymentLine)}</p>
<p>Next, pick a time for your call. We will prepare your plan before we meet and walk through it with you. The final plan is yours to keep after the call.</p>
${creditLine ? `<p>${escapeHtml(creditLine)}</p>` : ""}
<p>${escapeHtml(CONSULT_REFUND_POLICY)}</p>
${bookingUrl && !record.bookedAt ? `<p><a href="${escapeHtml(bookingUrl)}" style="display:inline-block;background:#0b422c;color:#ffffff;text-decoration:none;padding:12px 18px;border-radius:8px;font-family:Arial,sans-serif;font-weight:700;">${escapeHtml(quoted.ok ? quoted.quote.bookLabel : "Book your walkthrough")}</a></p>` : `<p>${escapeHtml(record.bookedAt ? "Your walkthrough is booked." : PLAN_BOOKING_NOT_CONNECTED)}</p>`}
<p>${escapeHtml(PLAN_QUESTIONS_AFTER)}</p>
</td></tr></table></td></tr></table></body></html>`;

  return {
    to: [email],
    subject: "Your Scalemaker HR plan is paid",
    text,
    html,
  };
}

export async function sendClientPlanConfirmation(
  record: ConsultRecord,
  fetchImpl: typeof fetch = fetch
): Promise<{ ok: boolean; skipped?: string; replyTo?: string }> {
  const message = await clientPlanConfirmation(record);
  if (!message) return { ok: false, skipped: "missing-email" };
  const result = await sendResendEmail(
    {
      from: RESULTS_FROM,
      to: message.to,
      replyTo: RESULTS_REPLY_TO,
      subject: message.subject,
      text: message.text,
      html: message.html,
    },
    fetchImpl
  );
  if (result.skipped) return { ok: false, skipped: result.skipped, replyTo: RESULTS_REPLY_TO };
  return { ok: result.ok, replyTo: RESULTS_REPLY_TO };
}

export type PlanDraftEmailStage = "booking" | "complete";

export function planDraftCompanyName(answers: IntakeAnswers, customerName: string): string {
  return answers.legalName.trim() || customerName.trim();
}

export function staceyPlanDraftSubject(input: {
  assessmentId: string;
  stage: PlanDraftEmailStage;
  companyName?: string;
}): string {
  if (input.stage === "complete") {
    const base = `Plan draft complete ${input.assessmentId}`;
    const company = input.companyName?.trim();
    return company ? `${base} ${company}` : base;
  }
  return `Plan draft ${input.assessmentId}`;
}

export function staceyDraftMessage(input: {
  assessmentId: string;
  customerEmail: string;
  draft: string;
  planDocUrl?: string | null;
  stage?: PlanDraftEmailStage;
  companyName?: string;
  unreadableWebsite?: UnreadableWebsite | null;
  answers?: IntakeAnswers;
}): { to: string[]; subject: string; text: string; html: string } {
  const docLine = input.planDocUrl?.trim()
    ? `${PLAN_DOC_INTERNAL_LABEL}: ${input.planDocUrl.trim()}`
    : null;
  const unreadableFlag =
    input.unreadableWebsite && !input.answers?.noWebsite
      ? staceyUnreadableWebsiteFlagLine(input.unreadableWebsite)
      : null;
  const websiteLine =
    input.stage === "complete" && input.answers
      ? staceyPlanWebsiteLine(input.answers)
      : null;
  const text = [
    ...(unreadableFlag ? [unreadableFlag, ""] : []),
    "Plan draft for Stacey only. Do not forward this draft to the client.",
    `Assessment ID: ${input.assessmentId}`,
    `Customer email: ${input.customerEmail}`,
    ...(websiteLine ? [websiteLine] : []),
    ...(docLine ? ["", docLine] : []),
    "",
    input.draft,
  ].join("\n");
  return {
    to: [CONTACT_EMAIL],
    subject: staceyPlanDraftSubject({
      assessmentId: input.assessmentId,
      stage: input.stage ?? "booking",
      companyName: input.companyName,
    }),
    text,
    html: `<div style="font-family:Georgia,serif;line-height:1.5;"><p style="font-weight:700;color:#0b422c;">Plan draft for Stacey only.</p><pre style="white-space:pre-wrap;font-family:Georgia,serif;">${escapeHtml(text)}</pre></div>`,
  };
}

export async function sendPlanDraftToStacey(
  input: {
    assessmentId: string;
    customerEmail: string;
    draft: string;
    planDocUrl?: string | null;
    stage?: PlanDraftEmailStage;
    companyName?: string;
    unreadableWebsite?: UnreadableWebsite | null;
    answers?: IntakeAnswers;
  },
  fetchImpl: typeof fetch = fetch
): Promise<{ ok: boolean; skipped?: string; to: string[] }> {
  const message = staceyDraftMessage(input);
  const result = await sendResendEmail(
    {
      from: RESULTS_FROM,
      to: message.to,
      replyTo: CONTACT_EMAIL,
      subject: message.subject,
      text: message.text,
      html: message.html,
    },
    fetchImpl
  );
  if (result.skipped) return { ok: false, skipped: result.skipped, to: message.to };
  return { ok: result.ok, to: message.to };
}