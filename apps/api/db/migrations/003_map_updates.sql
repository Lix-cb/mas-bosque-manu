-- 003 · Map updates from the admin panel.
-- Adds aid points, risk zones and geographic references to the kinds of points, and a
-- table with the time each version of the visitor download was published. Existing
-- rows keep their data.
-- phpMyAdmin: select the mas_bosque_manu database and import this file once, after 002.

ALTER TABLE points_of_interest
  MODIFY kind ENUM('kit', 'mirador', 'acceso', 'senal', 'otro', 'auxilio', 'riesgo', 'referencia') NOT NULL DEFAULT 'otro';

-- One row per version of the content pack (trails, places, signs, kits and tips that
-- are published). The version is the hash the visitor app compares; published_at is
-- when that content became available, shown on the phone as "last updated".
CREATE TABLE IF NOT EXISTS content_releases (
  version CHAR(16) NOT NULL,
  published_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  published_by INT UNSIGNED NULL,
  PRIMARY KEY (version),
  KEY ix_releases_published (published_at),
  CONSTRAINT fk_releases_staff FOREIGN KEY (published_by) REFERENCES staff (id)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO schema_migrations (version) VALUES ('003_map_updates');
