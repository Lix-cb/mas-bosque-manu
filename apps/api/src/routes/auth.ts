import { Router } from 'express';

import type { Pool } from '../db/pool.ts';
import { parse } from '../lib/validation.ts';
import { clientIp, getAuth, login, loginSchema, logout, requireStaff } from '../services/auth.ts';

export function authRouter(db: Pool): Router {
  const router = Router();
  const anyStaff = requireStaff(db, ['administrador', 'rescatista']);

  router.post('/login', async (req, res) => {
    const input = parse(loginSchema, req.body);
    res.json(await login(db, input, clientIp(req)));
  });

  router.get('/me', anyStaff, (_req, res) => {
    res.set('Cache-Control', 'no-store').json({ staff: getAuth(res).profile });
  });

  router.post('/logout', anyStaff, async (_req, res) => {
    await logout(db, getAuth(res));
    res.status(204).end();
  });

  return router;
}
