-- 002 · Geographic coordinates for trails and points of interest.
-- Adds optional WGS84 coordinates, set from the admin map once a position is
-- validated. Existing rows keep their data; coordinates start empty.
-- phpMyAdmin: import this file once, after 001.

ALTER TABLE trails
  ADD COLUMN latitude DECIMAL(9,6) NULL AFTER map_y,
  ADD COLUMN longitude DECIMAL(9,6) NULL AFTER latitude,
  ADD CONSTRAINT chk_trails_coordinates CHECK (
    (latitude IS NULL AND longitude IS NULL)
    OR (latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180)
  );

ALTER TABLE points_of_interest
  ADD COLUMN latitude DECIMAL(9,6) NULL AFTER map_y,
  ADD COLUMN longitude DECIMAL(9,6) NULL AFTER latitude,
  ADD CONSTRAINT chk_poi_coordinates CHECK (
    (latitude IS NULL AND longitude IS NULL)
    OR (latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180)
  );

INSERT IGNORE INTO schema_migrations (version) VALUES ('002_geo_coordinates');
