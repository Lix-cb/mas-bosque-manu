import { Router } from 'express';
import { z } from 'zod';

import type { Pool } from '../db/pool.ts';
import { forbidden } from '../lib/errors.ts';
import { parse } from '../lib/validation.ts';
import { getAuth, requireStaff } from '../services/auth.ts';
import {
  acceptIncident,
  acceptSchema,
  assignIncident,
  assignSchema,
  createPanelIncident,
  getIncident,
  listIncidents,
  listQuerySchema,
  panelIncidentSchema,
  transitionIncident,
  transitionSchema,
} from '../services/incidents.ts';

const folioSchema = z.string().regex(/^MBM-\d{4,}$/, 'Folio inválido.');

/**
 * Incident endpoints shared by the rescuer app and the admin panel. What each
 * account can read or change is decided here, on the server, from its role,
 * its assignments and the visibility setting.
 */
export function incidentsRouter(db: Pool): Router {
  const router = Router();
  router.use(requireStaff(db, ['administrador', 'rescatista']));

  router.get('/', async (req, res) => {
    const query = parse(listQuerySchema, req.query);
    const items = await listIncidents(db, getAuth(res).actor, query);
    res.set('Cache-Control', 'no-store').json({ items, generatedAt: new Date().toISOString() });
  });

  router.post('/', async (req, res) => {
    const { actor } = getAuth(res);
    if (actor.role !== 'administrador') throw forbidden();
    const input = parse(panelIncidentSchema, req.body);
    res.status(201).json({ incident: await createPanelIncident(db, actor, input) });
  });

  router.get('/:folio', async (req, res) => {
    const folio = parse(folioSchema, req.params.folio);
    res.set('Cache-Control', 'no-store').json({ incident: await getIncident(db, folio, getAuth(res).actor) });
  });

  router.post('/:folio/accept', async (req, res) => {
    const folio = parse(folioSchema, req.params.folio);
    const input = parse(acceptSchema, req.body);
    const { replayed, ...incident } = await acceptIncident(db, folio, getAuth(res).actor, input);
    res.json({ incident, replayed });
  });

  router.post('/:folio/transition', async (req, res) => {
    const folio = parse(folioSchema, req.params.folio);
    const input = parse(transitionSchema, req.body);
    const { replayed, ...incident } = await transitionIncident(db, folio, getAuth(res).actor, input);
    res.json({ incident, replayed });
  });

  router.post('/:folio/assign', async (req, res) => {
    const folio = parse(folioSchema, req.params.folio);
    const input = parse(assignSchema, req.body);
    const { replayed, ...incident } = await assignIncident(db, folio, getAuth(res).actor, input);
    res.json({ incident, replayed });
  });

  return router;
}
