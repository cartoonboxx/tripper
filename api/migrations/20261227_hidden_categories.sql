ALTER TABLE users
  ADD COLUMN IF NOT EXISTS hidden_category_ids uuid[] NOT NULL DEFAULT '{}';
