import { formatSlotTime } from "@/lib/consult-booking-slots";
import { bookingTopicLabel, type BookingTopic } from "@/lib/booking-topics";
import { bookingTimezone } from "@/lib/google-calendar-config";
import { RESULTS_FROM, RESULTS_REPLY_TO } from "@/lib/results-email";
import { sendResendEmail } from "@/lib/resend";
import { CONTACT_EMAIL } from "@/lib/site-contact";
import type { BookVerificationPayload } from "@/lib/book-verification-token";

const PUBLIC_BOOKING_DURATION_LABEL = "30-minute";

export async function sendBookVerificationCodeEmail(input: {
  email: string;
  code: string;
  name: string;
  fetchImpl?: typeof fetch;
}): Promise<{ ok: boolean; skipped?: string; error?: string }> {
  const subject = "Your Scalemaker HR booking verification code";
  const text = [
    `Hi ${input.name.trim() || "there"},`,
    "",
    `Your verification code is ${input.code}. It expires in 10 minutes.`,
    "",
    "If you did not request this, you can ignore this email.",
    "",
    "Scalemaker HR",
  ].join("\n");
  const html = `<p>Hi ${escapeHtml(input.name.trim() || "there")},</p>
<p>Your verification code is <strong>${escapeHtml(input.code)}</strong>. It expires in 10 minutes.</p>
<p>If you did not request this, you can ignore this email.</p>
<p>Scalemaker HR</p>`;

  const result = await sendResendEmail(
    {
      from: RESULTS_FROM,
      to: [input.email.trim()],
      replyTo: RESULTS_REPLY_TO,
      subject,
      text,
      html,
    },
    input.fetchImpl
  );
  if (result.skipped) return { ok: false, skipped: result.skipped };
  return { ok: result.ok, error: result.error };
}

export function publicBookingEventCopy(payload: BookVerificationPayload): {
  summary: string;
  description: string;
} {
  const topic = bookingTopicLabel(payload.topic as BookingTopic);
  const summary = topic ? `${topic} with Scalemaker HR` : "Consultation with Scalemaker HR";
  const tz = bookingTimezone();
  const when = formatSlotTime(payload.slotStart, tz);
  const lines = [
    `Name: ${payload.name}`,
    `Company: ${payload.company}`,
    `Email: ${payload.email}`,
    `Employees: ${payload.employeeBand}`,
    `Interest: ${topic || payload.topic}`,
    payload.notes.trim() ? `Notes: ${payload.notes.trim()}` : "",
  ].filter(Boolean);
  return {
    summary,
    description: [`Booked via scalemakerhr.com/book`, `When (Arizona): ${when}`, "", ...lines].join(
      "\n"
    ),
  };
}

export async function sendBookConfirmationEmails(input: {
  payload: BookVerificationPayload;
  hangoutLink?: string;
  fetchImpl?: typeof fetch;
}): Promise<{ visitorOk: boolean; teamOk: boolean }> {
  const tz = bookingTimezone();
  const when = formatSlotTime(input.payload.slotStart, tz);
  const topic = bookingTopicLabel(input.payload.topic as BookingTopic);
  const meetLine = input.hangoutLink?.trim()
    ? `Join link: ${input.hangoutLink.trim()}`
    : "We will send a calendar invite with the meeting link.";

  const visitorText = [
    `Hi ${input.payload.name},`,
    "",
    `You're confirmed for a ${PUBLIC_BOOKING_DURATION_LABEL} call with Scalemaker HR.`,
    `When: ${when}`,
    meetLine,
    "",
    "What to expect: we'll listen, ask a few clarifying questions, and share practical next steps. No pressure to buy on the call.",
    "",
    `Topic: ${topic || input.payload.topic}`,
    "",
    "Questions before then? Reply to this email.",
    "",
    "Scalemaker HR",
  ].join("\n");

  const teamText = [
    "Self-serve booking confirmed (/book).",
    `When: ${when}`,
    `Name: ${input.payload.name}`,
    `Company: ${input.payload.company}`,
    `Email: ${input.payload.email}`,
    `Employees: ${input.payload.employeeBand}`,
    `Topic: ${topic || input.payload.topic}`,
    input.payload.notes.trim() ? `Notes: ${input.payload.notes.trim()}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const visitor = await sendResendEmail(
    {
      from: RESULTS_FROM,
      to: [input.payload.email.trim()],
      replyTo: RESULTS_REPLY_TO,
      subject: "Your Scalemaker HR call is confirmed",
      text: visitorText,
      html: `<pre style="font-family:Georgia,serif;white-space:pre-wrap;">${escapeHtml(visitorText)}</pre>`,
    },
    input.fetchImpl
  );

  const team = await sendResendEmail(
    {
      from: RESULTS_FROM,
      to: [CONTACT_EMAIL],
      replyTo: input.payload.email.trim(),
      subject: `Booked: ${input.payload.name || input.payload.email}`,
      text: teamText,
      html: `<pre style="font-family:Georgia,serif;white-space:pre-wrap;">${escapeHtml(teamText)}</pre>`,
    },
    input.fetchImpl
  );

  return {
    visitorOk: visitor.ok || visitor.skipped === "missing-key",
    teamOk: team.ok || team.skipped === "missing-key",
  };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}