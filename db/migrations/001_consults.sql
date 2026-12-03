-- Plan B project-plan consults.
-- Apply with: psql "$DATABASE_URL" -f db/migrations/001_consults.sql
-- Safe to run more than once.

CREATE TABLE IF NOT EXISTS consults (
  assessment_id text PRIMARY KEY,
  email text NOT NULL,
  customer_name text NOT NULL DEFAULT '',
  stripe_session_id text UNIQUE,
  paid_at timestamptz,
  booking_clicked_at timestamptz,
  intake jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS consults_stripe_session_id_idx
  ON consults (stripe_session_id);
