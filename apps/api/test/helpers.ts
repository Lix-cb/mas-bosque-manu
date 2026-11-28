import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';

import { createApp } from '../src/app.ts';
import { config, type DbConfig } from '../src/config.ts';
import { dropDatabase, ensureDatabase, runMigrations } from '../src/db/migrate.ts';
import { createPool, type Pool } from '../src/db/pool.ts';
import { runSeed } from '../src/db/run-seed.ts';

/** Tests use their own database, rebuilt from scratch on every run. */
export const testDb: DbConfig = {
  ...config.db,
  database: process.env.TEST_DB_NAME ?? `${config.db.database}_test`,
};

export const PASSWORDS = { admin: 'Admin#Test1', rescuer: 'Rescate#Test1' };

export const ACCOUNTS = {
  admin: 'admin@bosque.test',
  alfa: 'rescate.alfa@bosque.test',
  bravo: 'rescate.bravo@bosque.test',
};

export async function rebuildTestDatabase(): Promise<void> {
  if (testDb.database === config.db.database) {
    throw new Error('Refusing to run tests against the main database.');
  }
  await dropDatabase(testDb);
  await ensureDatabase(testDb);
  await runMigrations(testDb, () => undefined);
  await runSeed(testDb, PASSWORDS);
}

export type TestServer = { baseUrl: string; pool: Pool; close: () => Promise<void> };

export async function startServer(): Promise<TestServer> {
  const pool = createPool(testDb);
  const app = createApp(pool, { logRequests: false });
  const server: Server = await new Promise((resolve) => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
  });
  const { port } = server.address() as AddressInfo;
  return {
    baseUrl: `http://127.0.0.1:${port}/api/v1`,
    pool,
    close: async () => {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      await pool.end();
    },
  };
}

export type ApiResponse<T = Record<string, unknown>> = { status: number; body: T; text: string; headers: Headers };

export async function api<T = Record<string, any>>(
  baseUrl: string,
  path: string,
  options: { method?: string; token?: string; body?: unknown; headers?: Record<string, string> } = {},
): Promise<ApiResponse<T>> {
  const response = await fetch(`${baseUrl}${path}`, {
    method: options.method ?? (options.body === undefined ? 'GET' : 'POST'),
    headers: {
      ...(options.body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      ...options.headers,
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const text = await response.text();
  let body: unknown = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = null;
  }
  return { status: response.status, body: body as T, text, headers: response.headers };
}

export async function loginAs(baseUrl: string, who: keyof typeof ACCOUNTS): Promise<string> {
  const response = await api(baseUrl, '/auth/login', {
    body: {
      email: ACCOUNTS[who],
      password: who === 'admin' ? PASSWORDS.admin : PASSWORDS.rescuer,
      app: who === 'admin' ? 'admin' : 'rescatista',
    },
  });
  if (response.status !== 200) throw new Error(`Login failed for ${who}: ${response.text}`);
  return response.body.token as string;
}

export function sosBody(overrides: Record<string, unknown> = {}) {
  return {
    clientRequestId: crypto.randomUUID(),
    reportSecret: Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url'),
    createdAt: new Date().toISOString(),
    description: 'Prueba automatizada: tobillo lastimado',
    reference: { type: 'trail', id: 'ruta-la-mesa', isManual: true },
    location: { latitude: 20.65, longitude: -103.56, accuracyM: 18, capturedAt: new Date().toISOString(), source: 'gps' },
    ...overrides,
  };
}
