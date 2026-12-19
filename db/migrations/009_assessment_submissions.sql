-- Website assessment submissions (full lead payload for later Platform import).
-- Apply with: psql "$DATABASE_URL" -f db/migrations/009_assessment_submissions.sql
-- Additive only. Safe to run more than once.

CREATE TABLE IF NOT EXISTS assessment_submissions (
  submission_id text PRIMARY KEY,
  payload jsonb NOT NULL,
  business_name text NOT NULL DEFAULT '',
  work_email text NOT NULL DEFAULT '',
  source text NOT NULL DEFAULT 'website' CHECK (source IN ('website', 'referral')),
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_contact_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS assessment_submissions_work_email_idx
  ON assessment_submissions (work_email);

CREATE INDEX IF NOT EXISTS assessment_submissions_last_contact_at_idx
  ON assessment_submissions (last_contact_at);