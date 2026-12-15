-- Book-first consult: resume links and reminder idempotency (additive).

ALTER TABLE consults
  ADD COLUMN IF NOT EXISTS intake_complete_at timestamptz,
  ADD COLUMN IF NOT EXISTS intake_resume_token text,
  ADD COLUMN IF NOT EXISTS intake_reminder_72h_sent_at timestamptz,
  ADD COLUMN IF NOT EXISTS intake_reminder_24h_sent_at timestamptz;

CREATE UNIQUE INDEX IF NOT EXISTS consults_intake_resume_token_key
  ON consults (intake_resume_token)
  WHERE intake_resume_token IS NOT NULL;