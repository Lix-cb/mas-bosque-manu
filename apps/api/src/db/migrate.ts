import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

import mysql, { type Connection, type RowDataPacket } from 'mysql2/promise';

import { API_ROOT, type DbConfig } from '../config.ts';

export const MIGRATIONS_DIR = path.join(API_ROOT, 'db', 'migrations');

type Log = (message: string) => void;

function assertSafeName(name: string): void {
  // The database name ends up inside CREATE/DROP DATABASE, which cannot be parameterized.
  if (!/^[A-Za-z0-9_]{1,64}$/.test(name)) {
    throw new Error(`Invalid database name "${name}". Use letters, digits and underscores only.`);
  }
}

/** Connection for setup scripts only: it allows multi-statement SQL files. */
export async function openAdminConnection(db: DbConfig, useDatabase: boolean): Promise<Connection> {
  const conn = await mysql.createConnection({
    host: db.host,
    port: db.port,
    user: db.user,
    password: db.password,
    database: useDatabase ? db.database : undefined,
    multipleStatements: true,
    timezone: 'Z',
    charset: 'utf8mb4_unicode_ci',
    connectTimeout: 5000,
    // Without FOUND_ROWS, a no-op "ON DUPLICATE KEY UPDATE" reports 0 affected rows,
    // which lets the seed tell new rows from existing ones.
    flags: ['-FOUND_ROWS'],
  });
  await conn.query(
    "SET time_zone = '+00:00', sql_mode = 'STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION'",
  );
  return conn;
}

/** Creates the database if it does not exist. Returns true when it was created. */
export async function ensureDatabase(db: DbConfig): Promise<boolean> {
  assertSafeName(db.database);
  const conn = await openAdminConnection(db, false);
  try {
    const [rows] = await conn.query<RowDataPacket[]>(
      'SELECT SCHEMA_NAME FROM information_schema.SCHEMATA WHERE SCHEMA_NAME = ?',
      [db.database],
    );
    if (rows.length > 0) return false;
    await conn.query(
      `CREATE DATABASE \`${db.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    );
    return true;
  } finally {
    await conn.end();
  }
}

export async function dropDatabase(db: DbConfig): Promise<void> {
  assertSafeName(db.database);
  const conn = await openAdminConnection(db, false);
  try {
    await conn.query(`DROP DATABASE IF EXISTS \`${db.database}\``);
  } finally {
    await conn.end();
  }
}

/** Migration versions found in db/migrations, in the order they are applied. */
export async function migrationVersions(): Promise<string[]> {
  const files = (await readdir(MIGRATIONS_DIR)).filter((file) => /^\d{3}_[\w-]+\.sql$/.test(file)).sort();
  return files.map((file) => file.replace(/\.sql$/, ''));
}

/**
 * Applies every file in db/migrations that is not yet recorded in schema_migrations,
 * in name order. MySQL commits DDL implicitly, so a failed migration must be fixed
 * by hand (or with `npm run db:reset` on a development database).
 */
export async function runMigrations(db: DbConfig, log: Log = console.log): Promise<string[]> {
  const conn = await openAdminConnection(db, true);
  try {
    await conn.query(
      `CREATE TABLE IF NOT EXISTS schema_migrations (
         version VARCHAR(100) NOT NULL,
         applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
         PRIMARY KEY (version)
       ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
    );
    const [appliedRows] = await conn.query<RowDataPacket[]>('SELECT version FROM schema_migrations');
    const applied = new Set(appliedRows.map((row) => String(row.version)));

    const ran: string[] = [];
    for (const version of await migrationVersions()) {
      if (applied.has(version)) continue;
      const file = `${version}.sql`;
      log(`[db] applying migration ${file}`);
      const sql = await readFile(path.join(MIGRATIONS_DIR, file), 'utf8');
      await conn.query(sql);
      await conn.query('INSERT IGNORE INTO schema_migrations (version) VALUES (?)', [version]);
      ran.push(version);
    }
    return ran;
  } finally {
    await conn.end();
  }
}
