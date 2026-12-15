-- Private prep event on Stacey's calendar. Apply the same way as 004 and 005:
--   psql "$DATABASE_URL" -f db/migrations/007_consult_prep_event.sql
-- Additive only. Safe to run more than once. Does not rewrite existing rows.

ALTER TABLE consults ADD COLUMN IF NOT EXISTS prep_event_id text;
