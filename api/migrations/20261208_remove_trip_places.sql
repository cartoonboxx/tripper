-- Places remain in the personal library; events keep their place_id references.
BEGIN;
DROP TABLE IF EXISTS trip_places;
COMMIT;
