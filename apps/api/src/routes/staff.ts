import { Router } from 'express';
import { z } from 'zod';

import { execute, selectRows, type Pool, type RowDataPacket } from '../db/pool.ts';
import { parse } from '../lib/validation.ts';
import { getAuth, requireStaff } from '../services/auth.ts';

type TeamRow = RowDataPacket & {
  id: string;
  name: string;
  note: string;
  availability: 'en_linea' | 'ocupado' | 'inactivo' | 'gestion';
  members: number;
  open_incidents: number;
};

/** Endpoints any signed-in staff member can use (rescuer profile tab). */
export function staffRouter(db: Pool): Router {
  const router = Router();
  const anyStaff = requireStaff(db, ['administrador', 'rescatista']);

  router.get('/teams', anyStaff, async (_req, res) => {
    const rows = await selectRows<TeamRow>(
      db,
      `SELECT t.id, t.name, t.note, t.availability,
              (SELECT COUNT(*) FROM staff s WHERE s.team_id = t.id AND s.is_active = 1) AS members,
              (SELECT COUNT(*) FROM incidents i WHERE i.assigned_team_id = t.id AND i.status <> 'cerrado') AS open_incidents
         FROM teams t
        WHERE t.is_active = 1
        ORDER BY t.name`,
    );
    res.json({
      items: rows.map((row) => ({
        id: row.id,
        name: row.name,
        note: row.note,
        availability: row.availability,
        members: Number(row.members),
        openIncidents: Number(row.open_incidents),
      })),
    });
  });

  router.patch('/me/availability', anyStaff, async (req, res) => {
    const auth = getAuth(res);
    const { availability } = parse(
      z.object({ availability: z.enum(['en_turno', 'ocupado', 'fuera_de_turno']) }),
      req.body,
    );
    await execute(db, 'UPDATE staff SET availability = ? WHERE id = ?', [availability, auth.actor.id]);
    res.json({ staff: { ...auth.profile, availability } });
  });

  return router;
}
