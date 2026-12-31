import { RESULTS_FROM, RESULTS_REPLY_TO } from "@/lib/results-email";
import type { PlanQuote } from "@/lib/plan-pricing";
import { hostDiscountLabel, type HostDiscountChoice } from "@/lib/consultant-host-discount";

export function consultCheckoutLinkClientEmail(input: {
  checkoutUrl: string;
  customerName: string;
  quote: PlanQuote;
  discount: HostDiscountChoice;
}): { subject: string; html: string; text: string } {
  const name = input.customerName.trim() || "there";
  const areas = input.quote.areaNames.join(", ");
  const discountLine =
    input.discount.mode === "full"
      ? ""
      : ` (${hostDiscountLabel(input.discount)} applied)`;
  const subject = "Complete your Project Plan Review checkout";
  const text = [
    `Hi ${name},`,
    "",
    `Here is your secure link to complete checkout for your 90-day HR project plan (${areas}), including a ${input.quote.callLabel} walkthrough call${discountLine}.`,
    "",
    input.checkoutUrl,
    "",
    "If you have questions, reply to this email or call (707) 722-5347.",
    "",
    "Scalemaker HR",
  ].join("\n");
  const html = `<div style="font-family:Georgia,serif;line-height:1.6;color:#1a1a1a;max-width:640px;">
<p>Hi ${escapeHtml(name)},</p>
<p>Here is your secure link to complete checkout for your 90-day HR project plan (<strong>${escapeHtml(areas)}</strong>), including a <strong>${escapeHtml(input.quote.callLabel)} walkthrough call</strong>${discountLine ? `<span>${escapeHtml(discountLine)}</span>` : ""}.</p>
<p style="margin:24px 0;"><a href="${escapeAttr(input.checkoutUrl)}" style="display:inline-block;background:#0b422c;color:#fff;padding:12px 20px;text-decoration:none;border-radius:6px;font-weight:600;">Complete checkout</a></p>
<p style="font-size:14px;color:#444;">Or copy this link:<br/><span style="word-break:break-all;">${escapeHtml(input.checkoutUrl)}</span></p>
<p style="font-size:14px;color:#444;">If you have questions, reply to this email or call (707) 722-5347.</p>
<p style="margin-top:24px;">Scalemaker HR</p>
</div>`;
  return { subject, html, text };
}

export function consultCheckoutLinkCopyEmail(input: {
  checkoutUrl: string;
  clientEmail: string;
  assessmentId: string;
  discount: HostDiscountChoice;
}): { subject: string; html: string; text: string } {
  const subject = `[Hosted session] Checkout link sent: ${input.assessmentId}`;
  const text = [
    "Consultant-hosted checkout link copy",
    `Assessment ID: ${input.assessmentId}`,
    `Client email: ${input.clientEmail}`,
    `Discount: ${hostDiscountLabel(input.discount)}`,
    `Lead source tag: consultant_hosted`,
    "",
    input.checkoutUrl,
  ].join("\n");
  const html = `<div style="font-family:Georgia,serif;line-height:1.6;">
<p><strong>Consultant-hosted checkout link copy</strong></p>
<ul>
<li>Assessment ID: ${escapeHtml(input.assessmentId)}</li>
<li>Client email: ${escapeHtml(input.clientEmail)}</li>
<li>Discount: ${escapeHtml(hostDiscountLabel(input.discount))}</li>
<li>Lead source tag: consultant_hosted</li>
</ul>
<p><a href="${escapeAttr(input.checkoutUrl)}">${escapeHtml(input.checkoutUrl)}</a></p>
</div>`;
  return { subject, html, text };
}

export const CONSULT_CHECKOUT_LINK_FROM = RESULTS_FROM;
export const CONSULT_CHECKOUT_LINK_REPLY_TO = RESULTS_REPLY_TO;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeAttr(value: string): string {
  return escapeHtml(value).replace(/'/g, "&#39;");
}