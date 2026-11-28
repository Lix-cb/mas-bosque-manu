import { Router } from 'express';

import type { Pool } from '../../db/pool.ts';
import { requireStaff } from '../../services/auth.ts';
import { catalogRouter } from './catalog.ts';
import { contentsRouter } from './contents.ts';
import { reportsRouter } from './reports.ts';
import { settingsRouter } from './settings.ts';
import { staffAdminRouter } from './staff.ts';

/** Admin panel endpoints. Every route requires an administrator session. */
export function adminRouter(db: Pool): Router {
  const router = Router();
  router.use(requireStaff(db, ['administrador']));
  router.use(reportsRouter(db));
  router.use(staffAdminRouter(db));
  router.use(catalogRouter(db));
  router.use(contentsRouter(db));
  router.use(settingsRouter(db));
  return router;
}
