BEGIN;
ALTER TABLE expenses ADD COLUMN IF NOT EXISTS source_event_id uuid;
CREATE UNIQUE INDEX IF NOT EXISTS expenses_trip_source_event_unique
  ON expenses (trip_id, source_event_id);
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'expenses_source_event_fk' AND conrelid = 'expenses'::regclass
  ) THEN
    ALTER TABLE expenses ADD CONSTRAINT expenses_source_event_fk
      FOREIGN KEY (source_event_id) REFERENCES plan_events(id) ON DELETE SET NULL;
  END IF;
END $$;
COMMIT;
