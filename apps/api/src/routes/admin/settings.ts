import { Router } from 'express';
import { z } from 'zod';

import { selectRows, type Pool, type RowDataPacket } from '../../db/pool.ts';
import { parse } from '../../lib/validation.ts';
import { audit } from '../../services/audit.ts';
import { clientIp, getAuth } from '../../services/auth.ts';
import { loadSettings, saveSettings, settingsSchema } from '../../services/settings.ts';
import { checkHealth } from '../health.ts';

type AuditRow = RowDataPacket & {
  id: number;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  detail: string | null;
  created_at: Date;
  actor_name: string | null;
};

export function settingsRouter(db: Pool): Router {
  const router = Router();

  router.get('/settings', async (_req, res) => {
    const health = await checkHealth(db);
    res.set('Cache-Control', 'no-store').json({
      settings: await loadSettings(db),
      services: [
        {
          id: 'auth',
          name: 'Autenticación',
          detail: 'Sesiones con token por dispositivo · contraseñas con scrypt',
          state: 'activo',
        },
        {
          id: 'api',
          name: 'API de incidentes',
          detail:
            health.database === 'ok'
              ? `En línea · base de datos ${health.databaseLatencyMs} ms · esquema ${health.schemaVersion ?? 'sin versión'}`
              : `En línea · ${health.error ?? 'sin base de datos'}`,
          state: health.database === 'ok' ? 'activo' : 'error',
        },
        {
          id: 'sos',
          name: 'Transporte de SOS',
          detail: 'Wi-Fi local (HTTP) activo · BLE y LoRaWAN pendientes de hardware',
          state: 'parcial',
        },
      ],
    });
  });

  router.put('/settings', async (req, res) => {
    const { actor } = getAuth(res);
    const input = parse(settingsSchema, req.body);
    const before = await loadSettings(db);
    await saveSettings(db, input, actor.id);
    const changed = (Object.keys(input) as (keyof typeof input)[])
      .filter((key) => before[key] !== input[key])
      .map((key) => `${key}: ${String(before[key])} → ${String(input[key])}`);
    await audit(db, {
      actorStaffId: actor.id,
      action: 'configuracion.cambio',
      entityType: 'settings',
      detail: changed.length > 0 ? changed.join(', ') : 'Sin cambios',
      ip: clientIp(req),
    });
    res.json({ settings: await loadSettings(db) });
  });

  router.get('/audit', async (req, res) => {
    const { limit } = parse(z.object({ limit: z.coerce.number().int().min(1).max(200).default(20) }), req.query);
    const rows = await selectRows<AuditRow>(
      db,
      `SELECT a.id, a.action, a.entity_type, a.entity_id, a.detail, a.created_at, s.display_name AS actor_name
         FROM audit_log a LEFT JOIN staff s ON s.id = a.actor_staff_id
        ORDER BY a.created_at DESC, a.id DESC
        LIMIT ?`,
      [limit],
    );
    res.set('Cache-Control', 'no-store').json({
      items: rows.map((row) => ({
        id: row.id,
        action: row.action,
        entityType: row.entity_type,
        entityId: row.entity_id,
        detail: row.detail,
        actorName: row.actor_name,
        createdAt: row.created_at.toISOString(),
      })),
    });
  });

  return router;
}
