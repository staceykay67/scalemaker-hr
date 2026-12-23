ALTER TABLE consults ADD COLUMN IF NOT EXISTS command_center_sync_status text;
ALTER TABLE consults ADD COLUMN IF NOT EXISTS command_center_sync_error text;