# Plan B project-plan consult

Paid follow-up for someone who finished the free People & Growth Readiness Assessment. The free assessment, `/api/leads`, and the footer booking link stay in place.

Flow:

1. Results page and results email offer a **$249** 90-day project-plan consult. The price is not shown on the other public pages.
2. `/assessment/consult` shows the refund and reschedule policy, then starts Stripe Checkout.
3. Stripe sends the customer to `/assessment/consult/success` after payment.
4. The success page confirms the payment, then sends them to the existing Google appointment link, then to the intake form.
5. Intake submit stores the answers and emails `staceykay@scalemakerhr.com` with the assessment id and a summary. That email is the hook for consult prep. This repo does not generate the 90-day plan.

## Environment variables

Add these in Vercel → **scalemaker-hr** → Settings → Environment Variables (Production and Preview). Do not commit secret values.

| Variable | Purpose |
| --- | --- |
| `STRIPE_SECRET_KEY` | Secret key for the Stripe account that owns the consult Price. Server only. |
| `STRIPE_CONSULT_PRICE_ID` | Price id for the one-time $249 consult. Sandbox price: `price_1UijaPJUdg70zQmo6hUNXlvo`. The app reads this from the environment and does not hardcode it. |
| `STRIPE_WEBHOOK_SECRET` | Signing secret from the Stripe webhook endpoint (`whsec_...`). |
| `DATABASE_URL` | Postgres connection string for the `consults` table. Required on Vercel. |

The intake notification reuses the existing `RESEND_API_KEY` and sends from `results@scalemakerhr.com`.

Local `npm run dev` without `DATABASE_URL` keeps consult rows in process memory. That memory is not shared across Vercel instances. Set `CONSULT_STORE=memory` only for local development and tests.

## Webhook

Register this endpoint in Stripe → Developers → Webhooks:

`https://scalemakerhr.com/api/stripe/webhook`

If production traffic uses the `www` host instead, register `https://www.scalemakerhr.com/api/stripe/webhook`. Use the host that actually serves the site. Preview deployments have their own URLs; register a separate endpoint only when you need to test a preview against Stripe.

Events to select:

- `checkout.session.completed`
- `checkout.session.async_payment_succeeded`
- `checkout.session.async_payment_failed`

The handler verifies `Stripe-Signature` with `STRIPE_WEBHOOK_SECRET`. It marks the consult paid only when the session metadata product is `plan-b-consult`, the mode is `payment`, and `payment_status` is `paid`. A repeated event for the same Checkout Session does not change the original paid time. `checkout.session.completed` with `payment_status` `unpaid` waits for `checkout.session.async_payment_succeeded`.

Fulfillment is the webhook, not the success page. The success page reads the paid row and polls for a few seconds while Stripe delivers the event.

## Database

Migration: `db/migrations/001_consults.sql`

```bash
psql "$DATABASE_URL" -f db/migrations/001_consults.sql
```

Table `consults`:

- `assessment_id` (primary key, the assessment `submissionId`)
- `email`
- `customer_name` (for the booking page; empty string when unknown)
- `stripe_session_id` (unique)
- `paid_at`
- `booking_clicked_at`
- `intake` (jsonb)
- `created_at`, `updated_at`

Apply that SQL to the Postgres database behind `DATABASE_URL`. Tests use an in-memory store and do not connect to a database.

## Refund copy

The customer-facing policy lives in one constant, `CONSULT_REFUND_POLICY` in `src/lib/consult-copy.ts`:

> Full refund or reschedule up to 24 hours before your call. No refunds once your plan has been delivered.

**DRAFT.** Stacey still has to confirm this wording before it is treated as final policy.

The $249 fee is described as fully credited toward a People Systems Diagnostic (audit) bought within 30 days. That sentence is `CONSULT_CREDIT_NOTE` in the same file.

## What stays unchanged

- Home, services, approach, contact, and the footer do not show the $249 price.
- Those pages still describe a complimentary results review, and the footer still links to `https://calendar.app.google/ZFCQCVsqrkq9RUTp6` with the label “Schedule a complimentary 30-minute results review.”
- The assessment wizard no longer promises that free review. The yes option now says the person wants to discuss a paid project-plan consult.
- `/api/leads` and `/api/contact` are unchanged aside from that schedule label flowing through the existing Formspree payload.
