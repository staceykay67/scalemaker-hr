-- Persist unreadable client website from plan draft for post-booking reminder copy.

ALTER TABLE consults
  ADD COLUMN IF NOT EXISTS website_unreadable_url text,
  ADD COLUMN IF NOT EXISTS website_unreadable_reason text;