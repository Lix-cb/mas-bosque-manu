import mysql, {
  type Pool,
  type PoolConnection,
  type ResultSetHeader,
  type RowDataPacket,
} from 'mysql2/promise';

import type { DbConfig } from '../config.ts';

export type { Pool, PoolConnection, ResultSetHeader, RowDataPacket };

/** Anything that can run a query: the pool or a connection inside a transaction. */
export type Queryable = Pool | PoolConnection;

// Every connection works in UTC and rejects invalid data instead of truncating it
// (XAMPP ships MariaDB with a permissive sql_mode).
const SESSION_SETUP =
  "SET time_zone = '+00:00', sql_mode = 'STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION'";

export function createPool(db: DbConfig, options: { connectionLimit?: number } = {}): Pool {
  const pool = mysql.createPool({
    host: db.host,
    port: db.port,
    user: db.user,
    password: db.password,
    database: db.database,
    connectionLimit: options.connectionLimit ?? 10,
    waitForConnections: true,
    connectTimeout: 5000,
    timezone: 'Z',
    decimalNumbers: true,
    charset: 'utf8mb4_unicode_ci',
  });

  // The underlying callback pool emits raw connections; the setup query is queued
  // before any query from the application.
  pool.pool.on('connection', (connection) => {
    connection.query(SESSION_SETUP, (error: Error | null) => {
      if (error) console.error('[db] could not configure the session:', error.message);
    });
  });

  return pool;
}

export async function withTransaction<T>(pool: Pool, work: (conn: PoolConnection) => Promise<T>): Promise<T> {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await work(conn);
    await conn.commit();
    return result;
  } catch (error) {
    try {
      await conn.rollback();
    } catch {
      // The connection may already be broken; the original error matters more.
    }
    throw error;
  } finally {
    conn.release();
  }
}

export async function selectRows<T extends RowDataPacket>(
  db: Queryable,
  sql: string,
  params: unknown[] = [],
): Promise<T[]> {
  const [rows] = await db.query<T[]>(sql, params);
  return rows;
}

export async function selectOne<T extends RowDataPacket>(
  db: Queryable,
  sql: string,
  params: unknown[] = [],
): Promise<T | null> {
  const rows = await selectRows<T>(db, sql, params);
  return rows[0] ?? null;
}

export async function execute(db: Queryable, sql: string, params: unknown[] = []): Promise<ResultSetHeader> {
  const [result] = await db.query<ResultSetHeader>(sql, params);
  return result;
}

export function isDuplicateKey(error: unknown, keyName?: string): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const err = error as { code?: string; sqlMessage?: string };
  if (err.code !== 'ER_DUP_ENTRY') return false;
  return keyName ? (err.sqlMessage ?? '').includes(keyName) : true;
}
