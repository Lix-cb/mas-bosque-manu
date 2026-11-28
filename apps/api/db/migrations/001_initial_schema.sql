-- 001 · Initial schema for Más Bosque Manu.
-- Compatible with MariaDB 10.4+ (XAMPP) and MySQL 8.0+.
-- All timestamps are stored in UTC; the API sets time_zone = '+00:00' per connection.

CREATE TABLE IF NOT EXISTS schema_migrations (
  version VARCHAR(100) NOT NULL,
  applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (version)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Response teams (Equipo Alfa, Bravo...). Availability is set from the admin panel.
CREATE TABLE IF NOT EXISTS teams (
  id VARCHAR(40) NOT NULL,
  name VARCHAR(80) NOT NULL,
  note VARCHAR(160) NOT NULL DEFAULT '',
  availability ENUM('en_linea', 'ocupado', 'inactivo', 'gestion') NOT NULL DEFAULT 'en_linea',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_teams_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Staff accounts. Visitors never have an account.
CREATE TABLE IF NOT EXISTS staff (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  email VARCHAR(190) NOT NULL,
  display_name VARCHAR(120) NOT NULL,
  role ENUM('administrador', 'rescatista') NOT NULL,
  team_id VARCHAR(40) NULL,
  password_hash VARCHAR(255) NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  availability ENUM('en_turno', 'ocupado', 'fuera_de_turno') NOT NULL DEFAULT 'en_turno',
  last_login_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_staff_email (email),
  KEY ix_staff_team (team_id),
  KEY ix_staff_role_active (role, is_active),
  CONSTRAINT fk_staff_team FOREIGN KEY (team_id) REFERENCES teams (id)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Opaque bearer tokens. Only the SHA-256 of each token is stored.
CREATE TABLE IF NOT EXISTS staff_sessions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  staff_id INT UNSIGNED NOT NULL,
  token_hash CHAR(64) NOT NULL,
  client_app ENUM('rescatista', 'admin') NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  expires_at DATETIME(3) NOT NULL,
  last_seen_at DATETIME(3) NULL,
  revoked_at DATETIME(3) NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_sessions_token (token_hash),
  KEY ix_sessions_staff (staff_id, revoked_at),
  CONSTRAINT fk_sessions_staff FOREIGN KEY (staff_id) REFERENCES staff (id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Settings editable from A08. Each key has a real effect in the API.
CREATE TABLE IF NOT EXISTS app_settings (
  setting_key VARCHAR(60) NOT NULL,
  setting_value VARCHAR(255) NOT NULL,
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  updated_by INT UNSIGNED NULL,
  PRIMARY KEY (setting_key),
  CONSTRAINT fk_settings_staff FOREIGN KEY (updated_by) REFERENCES staff (id)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Administrative actions (sign-ins, content, staff and settings changes).
CREATE TABLE IF NOT EXISTS audit_log (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  actor_staff_id INT UNSIGNED NULL,
  action VARCHAR(60) NOT NULL,
  entity_type VARCHAR(40) NULL,
  entity_id VARCHAR(60) NULL,
  detail VARCHAR(500) NULL,
  ip VARCHAR(45) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY ix_audit_created (created_at),
  KEY ix_audit_actor (actor_staff_id),
  CONSTRAINT fk_audit_staff FOREIGN KEY (actor_staff_id) REFERENCES staff (id)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Trails ("Rutas" layer). map_x/map_y are positions on the schematic plan (0-1),
-- not geographic coordinates.
CREATE TABLE IF NOT EXISTS trails (
  id VARCHAR(60) NOT NULL,
  name VARCHAR(120) NOT NULL,
  summary VARCHAR(200) NOT NULL DEFAULT '',
  description TEXT NOT NULL,
  difficulty ENUM('baja', 'media', 'alta') NULL,
  distance_label VARCHAR(60) NULL,
  duration_label VARCHAR(60) NULL,
  map_x DECIMAL(5,4) NULL,
  map_y DECIMAL(5,4) NULL,
  status ENUM('borrador', 'publicado', 'retirado') NOT NULL DEFAULT 'borrador',
  sort_order INT NOT NULL DEFAULT 0,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  updated_by INT UNSIGNED NULL,
  PRIMARY KEY (id),
  KEY ix_trails_status (status, sort_order),
  CONSTRAINT fk_trails_staff FOREIGN KEY (updated_by) REFERENCES staff (id)
    ON DELETE SET NULL,
  CONSTRAINT chk_trails_map CHECK (
    (map_x IS NULL OR map_x BETWEEN 0 AND 1) AND (map_y IS NULL OR map_y BETWEEN 0 AND 1)
  )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Places and trail signs ("Lugares" and "Señales" layers). Medical kits are places
-- of kind 'kit' with an extra row in `kits`.
CREATE TABLE IF NOT EXISTS points_of_interest (
  id VARCHAR(60) NOT NULL,
  trail_id VARCHAR(60) NULL,
  category ENUM('lugar', 'senal') NOT NULL,
  kind ENUM('kit', 'mirador', 'acceso', 'senal', 'otro') NOT NULL DEFAULT 'otro',
  name VARCHAR(120) NOT NULL,
  summary VARCHAR(200) NOT NULL DEFAULT '',
  description TEXT NOT NULL,
  map_x DECIMAL(5,4) NULL,
  map_y DECIMAL(5,4) NULL,
  status ENUM('borrador', 'publicado', 'retirado') NOT NULL DEFAULT 'borrador',
  sort_order INT NOT NULL DEFAULT 0,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  updated_by INT UNSIGNED NULL,
  PRIMARY KEY (id),
  KEY ix_poi_trail (trail_id),
  KEY ix_poi_status (status, category, sort_order),
  CONSTRAINT fk_poi_trail FOREIGN KEY (trail_id) REFERENCES trails (id)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT fk_poi_staff FOREIGN KEY (updated_by) REFERENCES staff (id)
    ON DELETE SET NULL,
  CONSTRAINT chk_poi_map CHECK (
    (map_x IS NULL OR map_x BETWEEN 0 AND 1) AND (map_y IS NULL OR map_y BETWEEN 0 AND 1)
  )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS kits (
  point_id VARCHAR(60) NOT NULL,
  contents TEXT NOT NULL,
  position_label VARCHAR(160) NOT NULL DEFAULT '',
  nearby_label VARCHAR(160) NOT NULL DEFAULT '',
  stock_status ENUM('sin_confirmar', 'verificado', 'incompleto') NOT NULL DEFAULT 'sin_confirmar',
  last_checked_at DATETIME(3) NULL,
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (point_id),
  CONSTRAINT fk_kits_point FOREIGN KEY (point_id) REFERENCES points_of_interest (id)
    ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Safety content shown in V13. Drafts never leave the API.
CREATE TABLE IF NOT EXISTS safety_contents (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  slug VARCHAR(80) NOT NULL,
  title VARCHAR(140) NOT NULL,
  summary VARCHAR(200) NOT NULL DEFAULT '',
  body TEXT NOT NULL,
  icon ENUM('signpost', 'water', 'battery', 'weather', 'shield', 'map', 'alert', 'folder') NOT NULL DEFAULT 'folder',
  placement ENUM('lista', 'destacado') NOT NULL DEFAULT 'lista',
  status ENUM('borrador', 'publicado', 'retirado') NOT NULL DEFAULT 'borrador',
  sort_order INT NOT NULL DEFAULT 0,
  revision INT UNSIGNED NOT NULL DEFAULT 1,
  published_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  updated_by INT UNSIGNED NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_contents_slug (slug),
  KEY ix_contents_status (status, placement, sort_order),
  CONSTRAINT fk_contents_staff FOREIGN KEY (updated_by) REFERENCES staff (id)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Incidents. Visitor SOS requests carry a client-generated UUID (idempotency key)
-- and the SHA-256 of a private secret that authorizes reading their status.
CREATE TABLE IF NOT EXISTS incidents (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  folio VARCHAR(20) NULL,
  client_request_id CHAR(36) NULL,
  report_secret_hash CHAR(64) NULL,
  source ENUM('visitante', 'panel', 'semilla') NOT NULL,
  channel VARCHAR(30) NOT NULL DEFAULT 'http_lan',
  is_test TINYINT(1) NOT NULL DEFAULT 1,
  title VARCHAR(140) NOT NULL,
  summary VARCHAR(200) NOT NULL,
  category ENUM('lesion', 'caida', 'rescate', 'consulta', 'otro') NOT NULL DEFAULT 'otro',
  priority ENUM('alta', 'media', 'baja') NOT NULL DEFAULT 'alta',
  status ENUM('nueva', 'recibido', 'despachado', 'en_sitio', 'evacuado', 'cerrado') NOT NULL DEFAULT 'nueva',
  description TEXT NULL,
  zone_label VARCHAR(160) NOT NULL DEFAULT '',
  trail_id VARCHAR(60) NULL,
  point_id VARCHAR(60) NULL,
  reference_is_manual TINYINT(1) NOT NULL DEFAULT 0,
  latitude DECIMAL(9,6) NULL,
  longitude DECIMAL(9,6) NULL,
  accuracy_m DECIMAL(8,1) NULL,
  location_captured_at DATETIME(3) NULL,
  location_source ENUM('gps', 'ultima_conocida', 'ninguna') NOT NULL DEFAULT 'ninguna',
  reported_at DATETIME(3) NOT NULL,
  received_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  assigned_staff_id INT UNSIGNED NULL,
  assigned_team_id VARCHAR(40) NULL,
  accepted_at DATETIME(3) NULL,
  closed_at DATETIME(3) NULL,
  resolution ENUM('atendido_en_sitio', 'evacuado', 'falsa_alarma', 'duplicado', 'sin_contacto') NULL,
  created_by_staff_id INT UNSIGNED NULL,
  version INT UNSIGNED NOT NULL DEFAULT 1,
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_incidents_folio (folio),
  UNIQUE KEY uq_incidents_client_request (client_request_id),
  KEY ix_incidents_status (status, received_at),
  KEY ix_incidents_assignee (assigned_staff_id, status),
  KEY ix_incidents_team (assigned_team_id, status),
  KEY ix_incidents_received (received_at),
  CONSTRAINT fk_incidents_trail FOREIGN KEY (trail_id) REFERENCES trails (id)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT fk_incidents_point FOREIGN KEY (point_id) REFERENCES points_of_interest (id)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT fk_incidents_assignee FOREIGN KEY (assigned_staff_id) REFERENCES staff (id),
  CONSTRAINT fk_incidents_team FOREIGN KEY (assigned_team_id) REFERENCES teams (id)
    ON UPDATE CASCADE,
  CONSTRAINT fk_incidents_creator FOREIGN KEY (created_by_staff_id) REFERENCES staff (id),
  CONSTRAINT chk_incidents_latitude CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90),
  CONSTRAINT chk_incidents_longitude CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180),
  CONSTRAINT chk_incidents_coordinates CHECK ((latitude IS NULL) = (longitude IS NULL))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Append-only history of every incident. client_action_id makes retried actions
-- idempotent: the same action can never be recorded twice.
CREATE TABLE IF NOT EXISTS incident_events (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  incident_id INT UNSIGNED NOT NULL,
  event_type ENUM('creado', 'aceptado', 'asignado', 'estado', 'cierre', 'nota') NOT NULL,
  from_status ENUM('nueva', 'recibido', 'despachado', 'en_sitio', 'evacuado', 'cerrado') NULL,
  to_status ENUM('nueva', 'recibido', 'despachado', 'en_sitio', 'evacuado', 'cerrado') NULL,
  actor_type ENUM('visitante', 'rescatista', 'administrador', 'sistema') NOT NULL,
  actor_staff_id INT UNSIGNED NULL,
  note TEXT NULL,
  client_action_id CHAR(36) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_events_action (client_action_id),
  KEY ix_events_incident (incident_id, created_at),
  CONSTRAINT fk_events_incident FOREIGN KEY (incident_id) REFERENCES incidents (id),
  CONSTRAINT fk_events_staff FOREIGN KEY (actor_staff_id) REFERENCES staff (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO schema_migrations (version) VALUES ('001_initial_schema');
