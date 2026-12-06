-- Run on production before merging the consult plan Google Doc feature.
ALTER TABLE consults ADD COLUMN IF NOT EXISTS plan_google_doc_id text;