import { Router } from 'express';
import { z } from 'zod';

import type { Pool } from '../db/pool.ts';
import { tooManyRequests, unauthorized } from '../lib/errors.ts';
import { RateLimiter } from '../lib/rate-limit.ts';
import { parse } from '../lib/validation.ts';
import { clientIp } from '../services/auth.ts';
import { buildContentPack } from '../services/content-pack.ts';
import { loadGeo } from '../services/geo.ts';
import { createVisitorIncident, getVisitorReport, visitorSosSchema } from '../services/incidents.ts';

/** Endpoints for the visitor app. Visitors never sign in. */
export function publicRouter(db: Pool): Router {
  const router = Router();
  // Retries reuse the same request id and do not create incidents, so this limit
  // only stops a device from flooding the inbox.
  const sosLimiter = new RateLimiter(30, 60 * 1000);

  router.get('/content-pack', async (_req, res) => {
    res.set('Cache-Control', 'no-store').json(await buildContentPack(db));
  });

  // Phones poll this while they are connected: a new version means there is an update.
  router.get('/content-pack/version', async (_req, res) => {
    const pack = await buildContentPack(db);
    res
      .set('Cache-Control', 'no-store')
      .json({ version: pack.version, generatedAt: pack.generatedAt, publishedAt: pack.publishedAt });
  });

  // OpenStreetMap paths and boundary (ODbL). The admin panel and the maps use it.
  router.get('/geo', (_req, res) => {
    const geo = loadGeo();
    if (!geo) {
      res.status(404).json({ error: { code: 'GEO_NOT_INSTALLED', message: 'No hay datos geográficos instalados.' } });
      return;
    }
    res.set('Cache-Control', 'public, max-age=3600').json(geo.data);
  });

  router.post('/sos', async (req, res) => {
    if (!sosLimiter.take(clientIp(req) ?? 'desconocida')) {
      throw tooManyRequests('Demasiadas solicitudes desde este dispositivo. Espera un momento y reintenta.');
    }
    const input = parse(visitorSosSchema, req.body);
    const { created, report } = await createVisitorIncident(db, input);
    res.status(created ? 201 : 200).json({ created, report });
  });

  router.get('/sos/:clientRequestId', async (req, res) => {
    const clientRequestId = parse(z.uuid(), req.params.clientRequestId);
    const secret = req.get('x-report-secret');
    if (!secret) throw unauthorized('REPORT_SECRET_REQUIRED', 'Falta la credencial privada de la solicitud.');
    res.set('Cache-Control', 'no-store').json(await getVisitorReport(db, clientRequestId, secret));
  });

  return router;
}
