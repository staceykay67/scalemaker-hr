-- Multi-company consult grouping (PR 4).
-- Apply with: psql "$DATABASE_URL" -f db/migrations/008_consult_group_id.sql
-- Additive only. Safe to run more than once.

ALTER TABLE consults ADD COLUMN IF NOT EXISTS group_id text;
ALTER TABLE consults ADD COLUMN IF NOT EXISTS company_areas text;

CREATE INDEX IF NOT EXISTS consults_group_id_idx ON consults (group_id)
  WHERE group_id IS NOT NULL;