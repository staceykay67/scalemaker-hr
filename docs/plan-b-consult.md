# Plan B project-plan consult

Paid follow-up for someone who finished the free People & Growth Readiness Assessment. The free assessment and `/api/leads` stay in place. The complimentary 30-minute review and its calendar link are removed.

Flow:

1. Results page and the scored results email offer a 90-day HR project plan. The client chooses 2, 3, or 4 areas. The two lowest-scoring areas start selected. A compliance badge can recommend an area. It does not check the box.
2. The server prices the choice: 2 areas $249 (60 minutes), 3 areas $378 (90 minutes), 4 areas $449 (120 minutes). $507 is not a price. Public pages other than results, the results email, and the payment confirmation stay price-free.
3. `/assessment/consult` shows that total, then starts Stripe Checkout. Checkout uses `price_data` and the product name Project Plan Review. The amount is not taken from the browser.
4. Stripe sends the customer to `/assessment/consult/success` after payment.
5. The success page confirms the payment, then links to `BOOKING_URL_60`, `BOOKING_URL_90`, or `BOOKING_URL_120`. There is no default calendar. If the matching variable is unset, the page says a booking link will be emailed within one business day.
6. Business Profile submit stores the answers and emails `staceykay@scalemakerhr.com`. Company website is optional. When a public website is present, the server reads the homepage and asks Vercel AI Gateway for a draft. The draft email goes only to Stacey. A failed fetch or draft still sends the Business Profile note. The page URL stays `/assessment/consult/intake`.
7. The payment webhook also emails the client a confirmation with the areas, price, call length, booking link or the one-business-day sentence, and the refund line. Google Calendar does not tell this site which time was booked, so the confirmation does not invent a date.

## Environment variables

Add these in Vercel → **scalemaker-hr** → Settings → Environment Variables (Production and Preview). Do not commit secret values.

| Variable | Purpose |
| --- | --- |
| `STRIPE_SECRET_KEY` | Secret key for Checkout. Server only. Swap this to the live key at ship. |
| `STRIPE_WEBHOOK_SECRET` | Signing secret from the Stripe webhook endpoint (`whsec_...`). Swap this with the live endpoint secret at ship. |
| `BOOKING_URL_60` | Booking link for a 2-area, 60-minute walkthrough. No fallback. |
| `BOOKING_URL_90` | Booking link for a 3-area, 90-minute walkthrough. No fallback. |
| `BOOKING_URL_120` | Booking link for a 4-area, 120-minute walkthrough. No fallback. |
| `AI_GATEWAY_API_KEY` | AI Gateway key for local, CI, and non-Vercel drafts. On Vercel the function uses the OIDC token from the `x-vercel-oidc-token` request header. A pasted key is not required there. |
| `AI_GATEWAY_MODEL` | Optional `provider/model` id. When unset, drafts use `openai/gpt-5-mini`. |
| `DATABASE_URL` | Postgres connection string for the `consults` table. Required on Vercel. |

The Business Profile notification uses the same Formspree path as assessment leads (`FORMSPREE_ASSESSMENT_ID`, or `FORMSPREE_CONTACT_ID` if the assessment form is unset). Both are already set on the Vercel project and already email `staceykay@scalemakerhr.com`. It does not use Resend. The subject is `Plan B Business Profile` plus the assessment id.

The visitor results email (`POST /api/results-email`) is a different path. It sends only through Resend when `RESEND_API_KEY` is set, from `results@scalemakerhr.com`. That variable is not set on the Vercel project **scalemaker-hr**, so the results email is not sending in production. The page still shows the score. Adding `RESEND_API_KEY` is what would turn that visitor email on. It is not required for the Business Profile notification.

Checkout builds `price_data` line items in code. Two areas is one $249 line. Three areas is a $249 line plus a $129 line. Four areas is one $449 line. Every line uses the product name Project Plan Review. The session metadata product value stays `plan-b-consult`, and it also stores the chosen area ids, the amount in cents, and the call length. Swapping the Stripe secret to the live account does not require a code change.

Local `npm run dev` without `DATABASE_URL` keeps consult rows in process memory. That memory is not shared across Vercel instances. Set `CONSULT_STORE=memory` only for local development and tests.

## Webhook

Register this endpoint in Stripe → Developers → Webhooks:

`https://www.scalemakerhr.com/api/stripe/webhook`

`https://scalemakerhr.com` redirects to `https://www.scalemakerhr.com` with HTTP 308. Stripe does not follow redirects for webhooks, so the endpoint has to be the `www` host. Preview deployments have their own URLs; register a separate endpoint only when you need to test a preview against Stripe.

Events to select:

- `checkout.session.completed`
- `checkout.session.async_payment_succeeded`
- `checkout.session.async_payment_failed`

The handler verifies `Stripe-Signature` with `STRIPE_WEBHOOK_SECRET`. It marks the consult paid only when the session metadata product is `plan-b-consult`, the mode is `payment`, and `payment_status` is `paid` or `no_payment_required` (for example a 100% promotion code). Fulfillment stores `amount_total` from the session as `amount_cents`, including `0`. A repeated event for the same Checkout Session does not change the original paid time. `checkout.session.completed` with `payment_status` `unpaid` waits for `checkout.session.async_payment_succeeded`.

Checkout Sessions set `allow_promotion_codes: true` unless a shareable link already supplied a code. Any site URL may include `?code=SMITH50`; the browser keeps that code through assessment and checkout (`sessionStorage` and a short first-party cookie). The server looks up active Stripe promotion codes and pre-applies them on the Checkout Session when valid; otherwise checkout still opens with manual promotion entry enabled.

Fulfillment is the webhook, not the success page. The success page reads the paid row and polls for a few seconds while Stripe delivers the event.

## Database

Migrations: `db/migrations/001_consults.sql`, then `db/migrations/002_consult_areas.sql`

The migration is additive. It uses `CREATE TABLE IF NOT EXISTS` and `CREATE INDEX IF NOT EXISTS`. It does not alter or drop any existing table.

```bash
psql "$DATABASE_URL" -f db/migrations/001_consults.sql
psql "$DATABASE_URL" -f db/migrations/002_consult_areas.sql
```

Table `consults`:

- `assessment_id` (primary key, the assessment `submissionId`)
- `email`
- `customer_name` (for the booking page; empty string when unknown)
- `stripe_session_id` (unique)
- `paid_at`
- `booking_clicked_at`
- `intake` (jsonb)
- `selected_areas` (comma-separated category ids; added by `002_consult_areas.sql`)
- `amount_cents` (server-computed; added by `002_consult_areas.sql`)
- `created_at`, `updated_at`

Apply that SQL to the Postgres database behind `DATABASE_URL`. Tests use an in-memory store and do not connect to a database.

## Refund copy

The customer-facing policy lives in one constant, `CONSULT_REFUND_POLICY` in `src/lib/consult-copy.ts`:

> Full refund or reschedule up to 24 hours before your call. No refunds once your plan has been delivered.

Stacey approved this wording.

The price sentence is: "The plan is $249 for 2 areas, with a 60-minute walkthrough call. Three areas are $378, with a 90-minute walkthrough call. Four areas are $449, with a 120-minute walkthrough call."

Before payment, the credit line is: "The amount you pay is credited toward future HR services with Scalemaker HR, including Fractional HR, if you book within 30 days of your walkthrough call." After payment it uses "you paid".

Compliance badge mapping: `wage`, `policies`, and `licenses` recommend HR Foundation and Compliance. `complaint` and `conflict` recommend Performance and Employee Relations. The badge is a recommendation only.

## What stays unchanged

- Home, services, approach, contact, and the footer do not show the $249 price.
- Those pages do not offer a complimentary 30-minute review. The footer, home, approach, services, and contact point to the assessment or Contact instead.
- The assessment wizard no longer promises that free review. The yes option now says the person wants to discuss a paid project-plan consult.
- `/api/leads` and `/api/contact` are unchanged aside from that schedule label flowing through the existing Formspree payload.
