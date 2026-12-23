import type { ConsultRecord } from "@/lib/consult-store";
import { formatSlotTime } from "@/lib/consult-booking-slots";
import { bookingTimezone } from "@/lib/google-calendar-config";
import { consultPaymentInternalSummary, formatAreaList, quotePlanAreas } from "@/lib/plan-pricing";
import { RESULTS_FROM } from "@/lib/results-email";
import { sendResendEmail } from "@/lib/resend";
import { CONTACT_EMAIL } from "@/lib/site-contact";

/** Not sent when a walkthrough is booked. The client calendar invite is the notice. */
export function staceyConsultBookedMessage(record: ConsultRecord): {
  to: string[];
  subject: string;
  text: string;
} | null {
  if (!record.bookingStart) return null;
  const quoted = quotePlanAreas(record.selectedAreas);
  const tz = bookingTimezone();
  const when = formatSlotTime(record.bookingStart, tz);
  const areas = quoted.ok ? formatAreaList(quoted.quote.areaNames) : record.selectedAreas.join(", ");
  const text = [
    "Consult walkthrough booked.",
    `Assessment ID: ${record.assessmentId}`,
    `Customer: ${record.customerName || "(no name)"} <${record.email}>`,
    consultPaymentInternalSummary({
      selectedAreas: record.selectedAreas,
      amountPaidCents: record.amountCents,
    }),
    `When: ${when}`,
    `Areas: ${areas || "(not recorded)"}`,
    record.bookingEventId ? `Calendar event: ${record.bookingEventId}` : "",
  ]
    .filter(Boolean)
    .join("\n");
  return {
    to: [CONTACT_EMAIL],
    subject: `Walkthrough booked - ${record.customerName || record.email}`,
    text,
  };
}

export async function sendStaceyConsultBookedNotice(
  record: ConsultRecord,
  fetchImpl: typeof fetch = fetch
): Promise<{ ok: boolean; skipped?: string }> {
  const message = staceyConsultBookedMessage(record);
  if (!message) return { ok: false, skipped: "no-booking" };
  const result = await sendResendEmail(
    {
      from: RESULTS_FROM,
      to: message.to,
      replyTo: record.email,
      subject: message.subject,
      text: message.text,
      html: `<pre style="font-family:Georgia,serif;white-space:pre-wrap;">${escapeHtml(message.text)}</pre>`,
    },
    fetchImpl
  );
  if (result.skipped) return { ok: false, skipped: result.skipped };
  return { ok: result.ok };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}