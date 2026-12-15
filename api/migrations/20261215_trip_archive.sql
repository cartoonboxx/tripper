-- Preserve the existing date-based archive once; future changes are explicit.
BEGIN;
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = current_schema() AND table_name = 'trips' AND column_name = 'archived'
  ) THEN
    ALTER TABLE trips ADD COLUMN archived boolean NOT NULL DEFAULT false;
    UPDATE trips SET archived = true WHERE end_date < CURRENT_DATE;
  END IF;
END $$;
COMMIT;
