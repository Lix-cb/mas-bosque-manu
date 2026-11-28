import { Router } from 'express';

import { selectOne, type Pool, type RowDataPacket } from '../db/pool.ts';
import { describeDatabaseError } from '../lib/db-errors.ts';

export type HealthReport = {
  service: 'mas-bosque-manu-api';
  /** The process answered this request. */
  api: 'ok';
  /** Whether a query against the database succeeded. */
  database: 'ok' | 'error';
  ready: boolean;
  databaseLatencyMs: number;
  schemaVersion: string | null;
  error: string | null;
  time: string;
};

export async function checkHealth(db: Pool): Promise<HealthReport> {
  const started = Date.now();
  try {
    const row = await selectOne<RowDataPacket & { version: string | null }>(
      db,
      'SELECT MAX(version) AS version FROM schema_migrations',
    );
    return {
      service: 'mas-bosque-manu-api',
      api: 'ok',
      database: 'ok',
      ready: true,
      databaseLatencyMs: Date.now() - started,
      schemaVersion: row?.version ?? null,
      error: null,
      time: new Date().toISOString(),
    };
  } catch (error) {
    return {
      service: 'mas-bosque-manu-api',
      api: 'ok',
      database: 'error',
      ready: false,
      databaseLatencyMs: Date.now() - started,
      schemaVersion: null,
      error: describeDatabaseError(error),
      time: new Date().toISOString(),
    };
  }
}

export function healthRouter(db: Pool): Router {
  const router = Router();

  // Always 200 while the process is alive; the body says whether the database works.
  router.get('/health', async (_req, res) => {
    res.set('Cache-Control', 'no-store').json(await checkHealth(db));
  });

  // 503 when the database cannot be queried. Useful for scripts and monitors.
  router.get('/health/ready', async (_req, res) => {
    const report = await checkHealth(db);
    res.set('Cache-Control', 'no-store').status(report.ready ? 200 : 503).json(report);
  });

  return router;
}
