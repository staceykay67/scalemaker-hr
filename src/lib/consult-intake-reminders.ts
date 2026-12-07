import {
  clientUnreadableWebsiteReminderLine,
  type UnreadableWebsite,
} from "@/lib/consult-unreadable-website";
import { followUpUrl } from "@/lib/consult-resume";
import type { ConsultRecord } from "@/lib/consult-store";
import { bookingTimezone } from "@/lib/google-calendar-config";
import { RESULTS_FROM, RESULTS_REPLY_TO } from "@/lib/results-email";
import { sendResendEmail } from "@/lib/resend";

const MS_HOUR = 60 * 60 * 1000;
/** Stored on consults as intake_reminder_72h_sent_at; sent once daily when the call is ~2-4 days out. */
const EARLY_MIN = 48 * MS_HOUR;
const EARLY_MAX = 96 * MS_HOUR;
/** Stored as intake_reminder_24h_sent_at; sent once daily when the call is within ~2 days. */
const DAY_BEFORE_MAX = 48 * MS_HOUR;

export type IntakeReminderKind = "72h" | "24h";

export function consultNeedsIntakeReminders(record: ConsultRecord): boolean {
  return Boolean(
    record.paidAt &&
      record.bookedAt &&
      record.bookingStart &&
      !record.intakeCompleteAt &&
      record.intakeResumeToken
  );
}

/**
 * At most one reminder per consult per cron run (daily). Early and day-before windows do not overlap.
 * Flags map to legacy column names: 72h = early (~48-96h before call), 24h = day-before (~0-48h).
 */
export function remindersDueForConsult(
  record: ConsultRecord,
  now: Date
): IntakeReminderKind[] {
  const kind = reminderKindDue(record, now);
  return kind ? [kind] : [];
}

export function reminderKindDue(record: ConsultRecord, now: Date): IntakeReminderKind | null {
  if (!consultNeedsIntakeReminders(record) || !record.bookingStart) return null;
  const callMs = new Date(record.bookingStart).getTime();
  if (!Number.isFinite(callMs) || callMs <= now.getTime()) return null;

  const untilCall = callMs - now.getTime();

  if (
    !record.intakeReminder24hSentAt &&
    untilCall > 0 &&
    untilCall <= DAY_BEFORE_MAX
  ) {
    return "24h";
  }

  if (
    !record.intakeReminder72hSentAt &&
    untilCall > EARLY_MIN &&
    untilCall <= EARLY_MAX
  ) {
    return "72h";
  }

  return null;
}

export function unreadableWebsiteFromRecord(record: ConsultRecord): UnreadableWebsite | null {
  const url = record.websiteUnreadableUrl?.trim();
  const reason = record.websiteUnreadableReason?.trim();
  if (!url || !reason) return null;
  return { url, reason };
}

export function renderIntakeReminderEmail(input: {
  record: ConsultRecord;
  origin?: string;
  unreadableWebsite?: UnreadableWebsite | null;
}): { subject: string; text: string; html: string; to: string[] } | null {
  const email = input.record.email.trim();
  const token = input.record.intakeResumeToken;
  if (!email || !token || !input.record.bookingStart) return null;

  const tz = bookingTimezone();
  const callWhen = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(new Date(input.record.bookingStart));

  const resume = followUpUrl(token, input.origin);
  const name = input.record.customerName.trim() || "there";
  const subject = "A few quick questions before your call";
  const unreadable =
    input.unreadableWebsite ?? unreadableWebsiteFromRecord(input.record);
  const unreadableLine = unreadable ? clientUnreadableWebsiteReminderLine(unreadable) : null;

  const text = [
    `Hello ${name},`,
    "",
    `Your Scalemaker HR walkthrough is scheduled for ${callWhen}.`,
    ...(unreadableLine ? ["", unreadableLine] : []),
    "",
    "When you have about three minutes, you can answer a few more short questions so we can prepare:",
    resume,
    "",
    "If you already finished them, you can ignore this note.",
  ].join("\n");

  const html = `<!DOCTYPE html>
<html lang="en"><body style="margin:0;background:#f6f4ef;color:#1c1c1c;font-family:Arial,sans-serif;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6f4ef;padding:24px 12px;"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #e4e0d8;border-radius:12px;">
<tr><td style="background:#0b422c;color:#ffffff;padding:20px 24px;font-size:14px;letter-spacing:0.04em;">SCALEMAKER HR</td></tr>
<tr><td style="padding:24px;font-size:16px;line-height:1.5;font-family:Georgia,serif;">
<p>Hello ${escapeHtml(name)},</p>
<p>Your walkthrough is scheduled for <strong>${escapeHtml(callWhen)}</strong>.</p>
${unreadableLine ? `<p>${escapeHtml(unreadableLine)}</p>` : ""}
<p>When you have about three minutes, you can answer a few more short questions so we can prepare:</p>
<p><a href="${escapeHtml(resume)}" style="display:inline-block;background:#0b422c;color:#ffffff;text-decoration:none;padding:12px 18px;border-radius:8px;font-family:Arial,sans-serif;font-weight:700;">Open your questions</a></p>
<p style="color:#85956f;font-size:14px;">If you already finished them, you can ignore this note.</p>
</td></tr></table></td></tr></table></body></html>`;

  return {
    to: [email],
    subject,
    text,
    html,
  };
}

export async function sendIntakeReminderEmail(
  record: ConsultRecord,
  options?: { origin?: string; fetchImpl?: typeof fetch }
): Promise<{ ok: boolean; skipped?: string }> {
  const payload = renderIntakeReminderEmail({ record, origin: options?.origin });
  if (!payload) return { ok: false, skipped: "missing-email" };
  return sendResendEmail(
    {
      from: RESULTS_FROM,
      replyTo: RESULTS_REPLY_TO,
      to: payload.to,
      subject: payload.subject,
      text: payload.text,
      html: payload.html,
    },
    options?.fetchImpl
  );
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}