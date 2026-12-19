-- Platform client approval sync (Engagement tracker Approve action). Additive only.

ALTER TABLE consults ADD COLUMN IF NOT EXISTS platform_id text;
ALTER TABLE consults ADD COLUMN IF NOT EXISTS approved_at timestamptz;
ALTER TABLE consults ADD COLUMN IF NOT EXISTS platform_sync_status text;
ALTER TABLE consults ADD COLUMN IF NOT EXISTS platform_sync_error text;

CREATE INDEX IF NOT EXISTS consults_platform_id_idx
  ON consults (platform_id)
  WHERE platform_id IS NOT NULL;