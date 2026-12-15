-- One-time paid consult booking and Google Calendar OAuth credentials.
-- Apply with: psql "$DATABASE_URL" -f db/migrations/003_consult_booking_google.sql
-- Additive only. Safe to run more than once.

ALTER TABLE consults ADD COLUMN IF NOT EXISTS booked_at timestamptz;
ALTER TABLE consults ADD COLUMN IF NOT EXISTS booking_start timestamptz;
ALTER TABLE consults ADD COLUMN IF NOT EXISTS booking_event_id text;

CREATE INDEX IF NOT EXISTS consults_booked_at_idx ON consults (booked_at);

CREATE TABLE IF NOT EXISTS google_calendar_credentials (
  id text PRIMARY KEY DEFAULT 'default',
  encrypted_refresh_token text NOT NULL,
  calendar_id text NOT NULL DEFAULT 'primary',
  updated_at timestamptz NOT NULL DEFAULT now()
);