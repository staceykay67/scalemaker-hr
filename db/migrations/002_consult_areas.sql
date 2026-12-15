-- Chosen plan areas and the server-computed amount.
-- Apply with: psql "$DATABASE_URL" -f db/migrations/002_consult_areas.sql
-- Additive only. Does not drop or rewrite existing columns. Safe to run more than once.

ALTER TABLE consults ADD COLUMN IF NOT EXISTS selected_areas text;
ALTER TABLE consults ADD COLUMN IF NOT EXISTS amount_cents integer;
