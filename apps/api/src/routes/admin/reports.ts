import { Router } from 'express';
import { z } from 'zod';

import { config } from '../../config.ts';
import { selectOne, selectRows, type Pool, type RowDataPacket } from '../../db/pool.ts';
import { RESOLUTION_LABEL, STATUS_LABEL, type IncidentStatus, type Resolution } from '../../domain/incidents.ts';
import {
  formatLocal,
  localDateStamp,
  monthBuckets,
  weekBuckets,
  yearToDateBuckets,
  type Bucket,
} from '../../lib/local-time.ts';
import { parse } from '../../lib/validation.ts';
import { audit } from '../../services/audit.ts';
import { clientIp, getAuth } from '../../services/auth.ts';
import { listIncidents } from '../../services/incidents.ts';
import { checkHealth } from '../health.ts';

const reportQuerySchema = z.object({
  range: z.enum(['30', '90', 'anio']).default('30'),
  status: z.enum(['todos', 'abiertos', 'cerrados']).default('todos'),
});

type ReportQuery = z.infer<typeof reportQuerySchema>;

const CATEGORY_LABEL: Record<string, string> = {
  lesion: 'Lesión',
  caida: 'Caída',
  rescate: 'Rescate',
  consulta: 'Consulta',
  otro: 'Otro',
};

function periodFor(range: ReportQuery['range'], now = new Date()): { from: Date; to: Date; buckets: Bucket[] } {
  const offset = config.timezoneOffset;
  if (range === 'anio') {
    const buckets = yearToDateBuckets(offset, now);
    return { from: buckets[0].start, to: now, buckets };
  }
  const days = range === '30' ? 30 : 90;
  const from = new Date(now.getTime() - days * 86_400_000);
  const buckets =
    range === '30'
      ? weekBuckets(days, offset, now)
      : monthBuckets(4, offset, now).filter((bucket) => bucket.end > from);
  return { from, to: now, buckets };
}

function statusFilter(status: ReportQuery['status']): string {
  if (status === 'abiertos') return " AND status <> 'cerrado'";
  if (status === 'cerrados') return " AND status = 'cerrado'";
  return '';
}

async function countByBucket(db: Pool, buckets: Bucket[], status: ReportQuery['status']) {
  if (buckets.length === 0) return [];
  const rows = await selectRows<RowDataPacket & { received_at: Date }>(
    db,
    `SELECT received_at FROM incidents WHERE received_at >= ? AND received_at < ?${statusFilter(status)}`,
    [buckets[0].start, buckets[buckets.length - 1].end],
  );
  return buckets.map((bucket) => ({
    key: bucket.key,
    label: bucket.label,
    value: rows.filter((row) => row.received_at >= bucket.start && row.received_at < bucket.end).length,
  }));
}

/** CSV cells are quoted, and text that a spreadsheet could run as a formula is neutralized. */
function csvCell(value: string | number | null): string {
  if (value === null) return '';
  let text = String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export function reportsRouter(db: Pool): Router {
  const router = Router();

  router.get('/dashboard', async (_req, res) => {
    const { actor } = getAuth(res);
    const incidents = await selectOne<
      RowDataPacket & { open_incidents: number | null; unassigned: number | null; last_24h: number | null }
    >(
      db,
      `SELECT SUM(status <> 'cerrado') AS open_incidents,
              SUM(status = 'nueva' AND assigned_staff_id IS NULL) AS unassigned,
              SUM(received_at >= UTC_TIMESTAMP(3) - INTERVAL 24 HOUR) AS last_24h
         FROM incidents`,
    );
    const staff = await selectOne<RowDataPacket & { active: number | null; available: number | null }>(
      db,
      `SELECT SUM(is_active = 1) AS active, SUM(is_active = 1 AND availability = 'en_turno') AS available
         FROM staff WHERE role = 'rescatista'`,
    );
    const health = await checkHealth(db);

    res.set('Cache-Control', 'no-store').json({
      generatedAt: new Date().toISOString(),
      kpis: {
        openIncidents: Number(incidents?.open_incidents ?? 0),
        unassigned: Number(incidents?.unassigned ?? 0),
        last24h: Number(incidents?.last_24h ?? 0),
        activeRescuers: Number(staff?.active ?? 0),
        availableRescuers: Number(staff?.available ?? 0),
      },
      services: {
        api: 'ok',
        database: health.database,
        databaseLatencyMs: health.databaseLatencyMs,
      },
      monthly: await countByBucket(db, monthBuckets(8, config.timezoneOffset), 'todos'),
      recent: await listIncidents(db, actor, { status: 'todos', order: 'recientes', limit: 5 }),
    });
  });

  router.get('/reports', async (req, res) => {
    const query = parse(reportQuerySchema, req.query);
    const period = periodFor(query.range);
    const filter = statusFilter(query.status);

    const totals = await selectOne<
      RowDataPacket & {
        total: number;
        closed: number | null;
        open_count: number | null;
        false_alarms: number | null;
        avg_accept_s: number | null;
        avg_close_s: number | null;
      }
    >(
      db,
      `SELECT COUNT(*) AS total,
              SUM(status = 'cerrado') AS closed,
              SUM(status <> 'cerrado') AS open_count,
              SUM(resolution = 'falsa_alarma') AS false_alarms,
              AVG(CASE WHEN accepted_at IS NOT NULL THEN TIMESTAMPDIFF(SECOND, received_at, accepted_at) END) AS avg_accept_s,
              AVG(CASE WHEN closed_at IS NOT NULL THEN TIMESTAMPDIFF(SECOND, received_at, closed_at) END) AS avg_close_s
         FROM incidents
        WHERE received_at >= ? AND received_at < ?${filter}`,
      [period.from, period.to],
    );
    const byCategory = await selectRows<RowDataPacket & { category: string; total: number }>(
      db,
      `SELECT category, COUNT(*) AS total FROM incidents
        WHERE received_at >= ? AND received_at < ?${filter}
        GROUP BY category ORDER BY total DESC`,
      [period.from, period.to],
    );

    const minutes = (seconds: number | null | undefined) =>
      seconds === null || seconds === undefined ? null : Math.round((Number(seconds) / 60) * 10) / 10;

    res.set('Cache-Control', 'no-store').json({
      range: query.range,
      status: query.status,
      from: period.from.toISOString(),
      to: period.to.toISOString(),
      totals: {
        incidents: Number(totals?.total ?? 0),
        closed: Number(totals?.closed ?? 0),
        open: Number(totals?.open_count ?? 0),
        falseAlarms: Number(totals?.false_alarms ?? 0),
      },
      averageAcceptMinutes: minutes(totals?.avg_accept_s),
      averageCloseMinutes: minutes(totals?.avg_close_s),
      series: await countByBucket(db, period.buckets, query.status),
      byCategory: byCategory.map((row) => ({
        category: row.category,
        label: CATEGORY_LABEL[row.category] ?? row.category,
        total: Number(row.total),
      })),
    });
  });

  router.get('/reports/incidents.csv', async (req, res) => {
    const { actor } = getAuth(res);
    const query = parse(reportQuerySchema, req.query);
    const period = periodFor(query.range);
    const offset = config.timezoneOffset;

    const rows = await selectRows<
      RowDataPacket & {
        folio: string;
        received_at: Date;
        category: string;
        priority: string;
        status: IncidentStatus;
        zone_label: string;
        source: string;
        assignee: string | null;
        team: string | null;
        accepted_at: Date | null;
        closed_at: Date | null;
        resolution: Resolution | null;
        is_test: number;
      }
    >(
      db,
      `SELECT i.folio, i.received_at, i.category, i.priority, i.status, i.zone_label, i.source,
              s.display_name AS assignee, t.name AS team, i.accepted_at, i.closed_at, i.resolution, i.is_test
         FROM incidents i
         LEFT JOIN staff s ON s.id = i.assigned_staff_id
         LEFT JOIN teams t ON t.id = i.assigned_team_id
        WHERE i.received_at >= ? AND i.received_at < ?${statusFilter(query.status).replace(/status/g, 'i.status')}
        ORDER BY i.received_at DESC`,
      [period.from, period.to],
    );

    const header = [
      'folio',
      'recibido',
      'categoria',
      'prioridad',
      'estado',
      'zona',
      'origen',
      'rescatista',
      'equipo',
      'aceptado',
      'cerrado',
      'resultado',
      'minutos_para_aceptar',
      'prueba',
    ];
    const lines = rows.map((row) =>
      [
        row.folio,
        formatLocal(row.received_at, offset),
        CATEGORY_LABEL[row.category] ?? row.category,
        row.priority,
        STATUS_LABEL[row.status],
        row.zone_label,
        row.source,
        row.assignee,
        row.team,
        formatLocal(row.accepted_at, offset),
        formatLocal(row.closed_at, offset),
        row.resolution ? RESOLUTION_LABEL[row.resolution] : '',
        row.accepted_at ? Math.round((row.accepted_at.getTime() - row.received_at.getTime()) / 6000) / 10 : null,
        row.is_test ? 'sí' : 'no',
      ]
        .map(csvCell)
        .join(','),
    );

    await audit(db, {
      actorStaffId: actor.id,
      action: 'reporte.exportado',
      entityType: 'reporte',
      detail: `Rango ${query.range}, estado ${query.status}, ${rows.length} filas`,
      ip: clientIp(req),
    });

    const filename = `incidentes-${query.range === 'anio' ? 'anio' : `${query.range}-dias`}-${query.status}-${localDateStamp(
      new Date(),
      offset,
    )}.csv`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    // The byte order mark lets Excel detect UTF-8 (accents in zone names).
    res.send(`﻿${header.join(',')}\r\n${lines.join('\r\n')}\r\n`);
  });

  return router;
}
