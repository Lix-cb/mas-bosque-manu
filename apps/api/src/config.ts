import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const API_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Values already present in the environment win over the .env file.
const envFile = path.join(API_ROOT, '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

function text(name: string, fallback: string): string {
  const value = process.env[name];
  return value === undefined || value.trim() === '' ? fallback : value.trim();
}

function integer(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === '') return fallback;
  const value = Number.parseInt(raw, 10);
  if (!Number.isFinite(value)) throw new Error(`${name} must be an integer (got "${raw}").`);
  return value;
}

function offset(name: string, fallback: string): string {
  const value = text(name, fallback);
  if (!/^[+-]\d{2}:\d{2}$/.test(value)) {
    throw new Error(`${name} must look like -06:00 (got "${value}").`);
  }
  return value;
}

export type DbConfig = {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
};

export const config = {
  host: text('API_HOST', '0.0.0.0'),
  port: integer('API_PORT', 4000),
  db: {
    host: text('DB_HOST', '127.0.0.1'),
    port: integer('DB_PORT', 3306),
    user: text('DB_USER', 'root'),
    // An empty password is valid (XAMPP default), so it is not trimmed or defaulted.
    password: process.env.DB_PASSWORD ?? '',
    database: text('DB_NAME', 'mas_bosque_manu'),
  } satisfies DbConfig,
  // `private` = pages served from this computer or the local network (see lib/cors.ts).
  corsOrigins: text('CORS_ORIGINS', 'private')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  timezoneOffset: offset('APP_TIMEZONE_OFFSET', '-06:00'),
  seedAdminPassword: text('SEED_ADMIN_PASSWORD', 'Admin-2026'),
  seedRescuerPassword: text('SEED_RESCUER_PASSWORD', 'Rescate-2026'),
  logRequests: text('LOG_REQUESTS', 'true') !== 'false',
};
