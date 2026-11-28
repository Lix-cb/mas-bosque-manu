import express, { type NextFunction, type Request, type Response } from 'express';

import { config } from './config.ts';
import type { Pool } from './db/pool.ts';
import { corsMiddleware } from './lib/cors.ts';
import { describeDatabaseError, isDatabaseUnavailable } from './lib/db-errors.ts';
import { HttpError } from './lib/errors.ts';
import { adminRouter } from './routes/admin/index.ts';
import { authRouter } from './routes/auth.ts';
import { healthRouter } from './routes/health.ts';
import { incidentsRouter } from './routes/incidents.ts';
import { publicRouter } from './routes/public.ts';
import { staffRouter } from './routes/staff.ts';

export function createApp(db: Pool, options: { logRequests?: boolean } = {}) {
  const app = express();
  app.disable('x-powered-by');

  app.use(corsMiddleware(config.corsOrigins));
  app.use((_req, res, next) => {
    // JSON only: browsers must not guess another content type or leak URLs onward.
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });
  app.use(express.json({ limit: '100kb' }));
  if (options.logRequests ?? config.logRequests) app.use(requestLogger);

  app.get('/', (_req, res) => {
    res.json({ service: 'Más Bosque Manu API', health: '/api/v1/health' });
  });
  app.use('/api/v1', healthRouter(db));
  app.use('/api/v1/public', publicRouter(db));
  app.use('/api/v1/auth', authRouter(db));
  app.use('/api/v1/incidents', incidentsRouter(db));
  app.use('/api/v1', staffRouter(db));
  app.use('/api/v1/admin', adminRouter(db));

  app.use((_req, res) => {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Ruta no encontrada.' } });
  });
  app.use(errorHandler);
  return app;
}

function requestLogger(req: Request, res: Response, next: NextFunction) {
  const started = process.hrtime.bigint();
  res.on('finish', () => {
    const ms = Number(process.hrtime.bigint() - started) / 1e6;
    console.log(`${req.method} ${req.originalUrl} → ${res.statusCode} (${ms.toFixed(0)} ms) ${req.ip ?? ''}`);
  });
  next();
}

function errorHandler(error: unknown, _req: Request, res: Response, next: NextFunction) {
  if (res.headersSent) {
    next(error);
    return;
  }
  if (error instanceof HttpError) {
    res.status(error.status).json({ error: { code: error.code, message: error.message, details: error.details } });
    return;
  }

  const err = error as { type?: string; status?: number };
  if (err.type === 'entity.parse.failed') {
    res.status(400).json({ error: { code: 'INVALID_JSON', message: 'El cuerpo de la solicitud no es JSON válido.' } });
    return;
  }
  if (err.type === 'entity.too.large') {
    res.status(413).json({ error: { code: 'PAYLOAD_TOO_LARGE', message: 'La solicitud es demasiado grande.' } });
    return;
  }
  if (isDatabaseUnavailable(error)) {
    console.error('[db]', describeDatabaseError(error));
    res.status(503).json({
      error: { code: 'DATABASE_UNAVAILABLE', message: 'El servidor no puede consultar la base de datos en este momento.' },
    });
    return;
  }

  console.error('[api] unexpected error:', error);
  res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Ocurrió un error inesperado en el servidor.' } });
}
