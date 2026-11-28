import { z } from 'zod';

import {
  execute,
  isDuplicateKey,
  selectOne,
  selectRows,
  withTransaction,
  type Pool,
  type PoolConnection,
  type Queryable,
  type RowDataPacket,
} from '../db/pool.ts';
import {
  CATEGORIES,
  INCIDENT_STATUSES,
  PRIORITIES,
  RESOLUTIONS,
  RESOLUTION_LABEL,
  STATUS_LABEL,
  allowedResolutions,
  allowedTransitions,
  canAccept,
  canView,
  defaultResolution,
  folioFor,
  type Actor,
  type IncidentAccessFacts,
  type IncidentCategory,
  type IncidentPriority,
  type IncidentStatus,
  type RescuerVisibility,
  type Resolution,
} from '../domain/incidents.ts';
import { badRequest, conflict, forbidden, notFound } from '../lib/errors.ts';
import { sameDigest, sha256Hex } from '../lib/tokens.ts';
import { optionalText, text } from '../lib/validation.ts';
import { loadSettings } from './settings.ts';

type IncidentRow = RowDataPacket & {
  id: number;
  folio: string;
  title: string;
  summary: string;
  category: IncidentCategory;
  priority: IncidentPriority;
  status: IncidentStatus;
  source: 'visitante' | 'panel' | 'semilla';
  channel: string;
  is_test: number;
  zone_label: string;
  description: string | null;
  trail_id: string | null;
  point_id: string | null;
  reference_is_manual: number;
  latitude: number | null;
  longitude: number | null;
  accuracy_m: number | null;
  location_captured_at: Date | null;
  location_source: 'gps' | 'ultima_conocida' | 'ninguna';
  reported_at: Date;
  received_at: Date;
  accepted_at: Date | null;
  closed_at: Date | null;
  resolution: Resolution | null;
  version: number;
  updated_at: Date;
  assigned_staff_id: number | null;
  assignee_name: string | null;
  assigned_team_id: string | null;
  team_name: string | null;
  reference_name: string | null;
  reference_type: 'trail' | 'point' | null;
  map_x: number | null;
  map_y: number | null;
  ref_latitude: number | null;
  ref_longitude: number | null;
};

type EventRow = RowDataPacket & {
  id: number;
  event_type: IncidentEventDto['type'];
  from_status: IncidentStatus | null;
  to_status: IncidentStatus | null;
  actor_type: IncidentEventDto['actor']['type'];
  actor_name: string | null;
  note: string | null;
  created_at: Date;
};

export type IncidentEventDto = {
  id: number;
  type: 'creado' | 'aceptado' | 'asignado' | 'estado' | 'cierre' | 'nota';
  fromStatus: IncidentStatus | null;
  toStatus: IncidentStatus | null;
  actor: { type: 'visitante' | 'rescatista' | 'administrador' | 'sistema'; displayName: string | null };
  note: string | null;
  createdAt: string;
};

export type IncidentDto = {
  folio: string;
  title: string;
  summary: string;
  category: IncidentCategory;
  priority: IncidentPriority;
  status: IncidentStatus;
  source: IncidentRow['source'];
  isTest: boolean;
  zoneLabel: string;
  description: string | null;
  reference: {
    type: 'trail' | 'point';
    id: string;
    name: string;
    isManual: boolean;
    mapX: number | null;
    mapY: number | null;
    /** Validated coordinates of the reference, when the admin has set them. */
    latitude: number | null;
    longitude: number | null;
  } | null;
  location: {
    latitude: number;
    longitude: number;
    accuracyM: number | null;
    capturedAt: string | null;
    source: 'gps' | 'ultima_conocida';
  } | null;
  reportedAt: string;
  receivedAt: string;
  acceptedAt: string | null;
  closedAt: string | null;
  resolution: Resolution | null;
  assignee: { id: number; displayName: string; teamId: string | null; teamName: string | null } | null;
  version: number;
  updatedAt: string;
};

export type IncidentDetailDto = IncidentDto & {
  events: IncidentEventDto[];
  allowedTransitions: IncidentStatus[];
  closeResolutions: Resolution[];
  canAccept: boolean;
};

/** What a visitor can see about their own request. No staff names, notes or internals. */
export type VisitorReportDto = {
  clientRequestId: string;
  folio: string;
  status: IncidentStatus;
  isTest: boolean;
  receivedAt: string;
  acceptedAt: string | null;
  closedAt: string | null;
  assigneeLabel: string | null;
  timeline: { status: IncidentStatus; at: string }[];
  updatedAt: string;
};

const iso = (value: Date | null): string | null => (value ? value.toISOString() : null);

const INCIDENT_COLUMNS = `
  i.id, i.folio, i.title, i.summary, i.category, i.priority, i.status, i.source, i.channel, i.is_test,
  i.zone_label, i.description, i.trail_id, i.point_id, i.reference_is_manual,
  i.latitude, i.longitude, i.accuracy_m, i.location_captured_at, i.location_source,
  i.reported_at, i.received_at, i.accepted_at, i.closed_at, i.resolution, i.version, i.updated_at,
  i.assigned_staff_id, s.display_name AS assignee_name, i.assigned_team_id, t.name AS team_name,
  COALESCE(p.name, tr.name) AS reference_name,
  CASE WHEN i.point_id IS NOT NULL THEN 'point' WHEN i.trail_id IS NOT NULL THEN 'trail' ELSE NULL END AS reference_type,
  COALESCE(p.map_x, tr.map_x) AS map_x,
  COALESCE(p.map_y, tr.map_y) AS map_y,
  COALESCE(p.latitude, tr.latitude) AS ref_latitude,
  COALESCE(p.longitude, tr.longitude) AS ref_longitude`;

const INCIDENT_FROM = `
  FROM incidents i
  LEFT JOIN staff s ON s.id = i.assigned_staff_id
  LEFT JOIN teams t ON t.id = i.assigned_team_id
  LEFT JOIN trails tr ON tr.id = i.trail_id
  LEFT JOIN points_of_interest p ON p.id = i.point_id`;

function facts(row: { status: IncidentStatus; assigned_staff_id: number | null; assigned_team_id: string | null }): IncidentAccessFacts {
  return { status: row.status, assignedStaffId: row.assigned_staff_id, assignedTeamId: row.assigned_team_id };
}

export function toIncidentDto(row: IncidentRow): IncidentDto {
  const referenceId = row.point_id ?? row.trail_id;
  return {
    folio: row.folio,
    title: row.title,
    summary: row.summary,
    category: row.category,
    priority: row.priority,
    status: row.status,
    source: row.source,
    isTest: Boolean(row.is_test),
    zoneLabel: row.zone_label,
    description: row.description,
    reference:
      referenceId && row.reference_type
        ? {
            type: row.reference_type,
            id: referenceId,
            name: row.reference_name ?? row.zone_label,
            isManual: Boolean(row.reference_is_manual),
            mapX: row.map_x,
            mapY: row.map_y,
            latitude: row.ref_latitude,
            longitude: row.ref_longitude,
          }
        : null,
    location:
      row.latitude !== null && row.longitude !== null && row.location_source !== 'ninguna'
        ? {
            latitude: row.latitude,
            longitude: row.longitude,
            accuracyM: row.accuracy_m,
            capturedAt: iso(row.location_captured_at),
            source: row.location_source,
          }
        : null,
    reportedAt: row.reported_at.toISOString(),
    receivedAt: row.received_at.toISOString(),
    acceptedAt: iso(row.accepted_at),
    closedAt: iso(row.closed_at),
    resolution: row.resolution,
    assignee:
      row.assigned_staff_id !== null
        ? {
            id: row.assigned_staff_id,
            displayName: row.assignee_name ?? 'Rescatista',
            teamId: row.assigned_team_id,
            teamName: row.team_name,
          }
        : null,
    version: row.version,
    updatedAt: row.updated_at.toISOString(),
  };
}

async function loadEvents(db: Queryable, incidentId: number): Promise<IncidentEventDto[]> {
  const rows = await selectRows<EventRow>(
    db,
    `SELECT e.id, e.event_type, e.from_status, e.to_status, e.actor_type, s.display_name AS actor_name,
            e.note, e.created_at
       FROM incident_events e
       LEFT JOIN staff s ON s.id = e.actor_staff_id
      WHERE e.incident_id = ?
      ORDER BY e.created_at, e.id`,
    [incidentId],
  );
  return rows.map((row) => ({
    id: row.id,
    type: row.event_type,
    fromStatus: row.from_status,
    toStatus: row.to_status,
    actor: { type: row.actor_type, displayName: row.actor_name },
    note: row.note,
    createdAt: row.created_at.toISOString(),
  }));
}

async function findIncidentRow(db: Queryable, where: string, params: unknown[]): Promise<IncidentRow | null> {
  return selectOne<IncidentRow>(db, `SELECT ${INCIDENT_COLUMNS} ${INCIDENT_FROM} WHERE ${where}`, params);
}

function visibilityFilter(actor: Actor, visibility: RescuerVisibility): { sql: string; params: unknown[] } {
  if (actor.role === 'administrador' || visibility === 'todos') return { sql: '1 = 1', params: [] };
  const parts = ["(i.status = 'nueva' AND i.assigned_staff_id IS NULL)", 'i.assigned_staff_id = ?'];
  const params: unknown[] = [actor.id];
  if (visibility === 'equipo' && actor.teamId) {
    parts.push('i.assigned_team_id = ?');
    params.push(actor.teamId);
  }
  return { sql: `(${parts.join(' OR ')})`, params };
}

function likePattern(value: string): string {
  return `%${value.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
}

export const listQuerySchema = z.object({
  status: z.enum(['abiertos', 'cerrados', 'todos']).default('todos'),
  q: z.string().trim().max(80).optional(),
  /** Only closed incidents closed within this many hours (rescuer inbox). */
  closedWithinHours: z.coerce.number().int().min(1).max(24 * 365).optional(),
  from: z.iso.datetime().optional(),
  to: z.iso.datetime().optional(),
  order: z.enum(['prioridad', 'recientes']).default('prioridad'),
  limit: z.coerce.number().int().min(1).max(500).default(200),
});

export type ListQuery = z.infer<typeof listQuerySchema>;

export async function listIncidents(db: Pool, actor: Actor, query: ListQuery): Promise<IncidentDto[]> {
  const settings = await loadSettings(db);
  const visibility = visibilityFilter(actor, settings.rescuerVisibility);
  const where: string[] = [visibility.sql];
  const params: unknown[] = [...visibility.params];

  if (query.status === 'abiertos') where.push("i.status <> 'cerrado'");
  if (query.status === 'cerrados') where.push("i.status = 'cerrado'");
  if (query.closedWithinHours) {
    where.push("(i.status <> 'cerrado' OR i.closed_at >= UTC_TIMESTAMP(3) - INTERVAL ? HOUR)");
    params.push(query.closedWithinHours);
  }
  if (query.from) {
    where.push('i.received_at >= ?');
    params.push(new Date(query.from));
  }
  if (query.to) {
    where.push('i.received_at < ?');
    params.push(new Date(query.to));
  }
  if (query.q) {
    // utf8mb4_unicode_ci ignores case and accents, so "senal" finds "Señal".
    where.push('(i.folio LIKE ? OR i.title LIKE ? OR i.summary LIKE ? OR i.zone_label LIKE ? OR i.category LIKE ?)');
    const pattern = likePattern(query.q);
    params.push(pattern, pattern, pattern, pattern, pattern);
  }

  const order =
    query.order === 'recientes'
      ? 'i.received_at DESC, i.id DESC'
      : "(i.status = 'cerrado') ASC, FIELD(i.priority, 'alta', 'media', 'baja'), i.received_at DESC";

  const rows = await selectRows<IncidentRow>(
    db,
    `SELECT ${INCIDENT_COLUMNS} ${INCIDENT_FROM} WHERE ${where.join(' AND ')} ORDER BY ${order} LIMIT ?`,
    [...params, query.limit],
  );
  return rows.map(toIncidentDto);
}

async function detailFor(db: Pool, row: IncidentRow, actor: Actor): Promise<IncidentDetailDto> {
  const access = facts(row);
  return {
    ...toIncidentDto(row),
    events: await loadEvents(db, row.id),
    allowedTransitions: allowedTransitions(access, actor),
    closeResolutions: row.status === 'cerrado' ? [] : allowedResolutions(row.status, actor),
    canAccept: canAccept(access, actor),
  };
}

export async function getIncident(db: Pool, folio: string, actor: Actor): Promise<IncidentDetailDto> {
  const settings = await loadSettings(db);
  const row = await findIncidentRow(db, 'i.folio = ?', [folio]);
  if (!row) throw notFound('No encontramos ese incidente.');
  if (!canView(facts(row), actor, settings.rescuerVisibility)) {
    throw forbidden(
      row.assignee_name ? `Este incidente está asignado a ${row.assignee_name}.` : 'Este incidente está asignado a otro equipo.',
      'INCIDENT_NOT_VISIBLE',
    );
  }
  return detailFor(db, row, actor);
}

async function getIncidentById(db: Pool, id: number, actor: Actor): Promise<IncidentDetailDto> {
  const row = await findIncidentRow(db, 'i.id = ?', [id]);
  if (!row) throw notFound('No encontramos ese incidente.');
  return detailFor(db, row, actor);
}

type LockedIncident = RowDataPacket & {
  id: number;
  status: IncidentStatus;
  assigned_staff_id: number | null;
  assigned_team_id: string | null;
};

async function lockIncident(conn: PoolConnection, folio: string): Promise<LockedIncident> {
  const row = await selectOne<LockedIncident>(
    conn,
    'SELECT id, status, assigned_staff_id, assigned_team_id FROM incidents WHERE folio = ? FOR UPDATE',
    [folio],
  );
  if (!row) throw notFound('No encontramos ese incidente.');
  return row;
}

/** Returns the incident id if this action was already recorded (a retried request). */
async function findRecordedAction(conn: PoolConnection, actionId: string, incidentId: number): Promise<boolean> {
  const row = await selectOne<RowDataPacket & { incident_id: number }>(
    conn,
    'SELECT incident_id FROM incident_events WHERE client_action_id = ? FOR UPDATE',
    [actionId],
  );
  if (!row) return false;
  if (row.incident_id !== incidentId) {
    throw conflict('ACTION_ID_REUSED', 'Este identificador de acción ya se usó en otro incidente.');
  }
  return true;
}

type NewEvent = {
  incidentId: number;
  type: IncidentEventDto['type'];
  from: IncidentStatus | null;
  to: IncidentStatus | null;
  actorType: IncidentEventDto['actor']['type'];
  actorStaffId: number | null;
  note: string | null;
  actionId: string | null;
};

async function insertEvent(conn: PoolConnection, event: NewEvent): Promise<void> {
  await execute(
    conn,
    `INSERT INTO incident_events
       (incident_id, event_type, from_status, to_status, actor_type, actor_staff_id, note, client_action_id, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(3))`,
    [event.incidentId, event.type, event.from, event.to, event.actorType, event.actorStaffId, event.note, event.actionId],
  );
}

type ActionOutcome = { id: number; replayed: boolean };

/**
 * Runs a state-changing action. If two copies of the same retried request race,
 * the unique key on client_action_id rejects the second one and it is answered
 * with the current state instead of an error.
 */
async function runAction(
  db: Pool,
  folio: string,
  actor: Actor,
  work: (conn: PoolConnection) => Promise<ActionOutcome>,
): Promise<IncidentDetailDto & { replayed: boolean }> {
  try {
    const outcome = await withTransaction(db, work);
    return { ...(await getIncidentById(db, outcome.id, actor)), replayed: outcome.replayed };
  } catch (error) {
    if (!isDuplicateKey(error, 'uq_events_action')) throw error;
    const row = await findIncidentRow(db, 'i.folio = ?', [folio]);
    if (!row) throw notFound('No encontramos ese incidente.');
    return { ...(await detailFor(db, row, actor)), replayed: true };
  }
}

export const acceptSchema = z.object({ actionId: z.uuid() });

export async function acceptIncident(db: Pool, folio: string, actor: Actor, input: z.infer<typeof acceptSchema>) {
  if (actor.role !== 'rescatista') throw forbidden('Solo los rescatistas pueden aceptar incidentes.');

  return runAction(db, folio, actor, async (conn) => {
    // The row lock serializes concurrent accepts: the second one waits, then sees
    // the incident already assigned.
    const row = await lockIncident(conn, folio);
    if (await findRecordedAction(conn, input.actionId, row.id)) return { id: row.id, replayed: true };
    if (row.assigned_staff_id === actor.id) return { id: row.id, replayed: true };

    if (row.status !== 'nueva' || row.assigned_staff_id !== null) {
      const owner = row.assigned_staff_id
        ? await selectOne<RowDataPacket & { display_name: string; team_name: string | null }>(
            conn,
            'SELECT s.display_name, t.name AS team_name FROM staff s LEFT JOIN teams t ON t.id = s.team_id WHERE s.id = ?',
            [row.assigned_staff_id],
          )
        : null;
      throw conflict(
        'ALREADY_ASSIGNED',
        owner
          ? `${owner.display_name}${owner.team_name ? ` (${owner.team_name})` : ''} ya aceptó este incidente.`
          : 'Este incidente ya no está disponible para aceptar.',
        { status: row.status, assignee: owner ? { displayName: owner.display_name, teamName: owner.team_name } : null },
      );
    }

    await execute(
      conn,
      `UPDATE incidents
          SET status = 'recibido', assigned_staff_id = ?, assigned_team_id = ?,
              accepted_at = UTC_TIMESTAMP(3), version = version + 1
        WHERE id = ?`,
      [actor.id, actor.teamId, row.id],
    );
    await insertEvent(conn, {
      incidentId: row.id,
      type: 'aceptado',
      from: 'nueva',
      to: 'recibido',
      actorType: 'rescatista',
      actorStaffId: actor.id,
      note: null,
      actionId: input.actionId,
    });
    return { id: row.id, replayed: false };
  });
}

export const transitionSchema = z.object({
  toStatus: z.enum(INCIDENT_STATUSES),
  expectedStatus: z.enum(INCIDENT_STATUSES).optional(),
  note: optionalText(1000),
  resolution: z.enum(RESOLUTIONS).nullish(),
  actionId: z.uuid(),
});

export async function transitionIncident(
  db: Pool,
  folio: string,
  actor: Actor,
  input: z.infer<typeof transitionSchema>,
) {
  const settings = await loadSettings(db);

  return runAction(db, folio, actor, async (conn) => {
    const row = await lockIncident(conn, folio);
    if (await findRecordedAction(conn, input.actionId, row.id)) return { id: row.id, replayed: true };

    const access = facts(row);
    if (!canView(access, actor, settings.rescuerVisibility)) {
      throw forbidden('Este incidente está asignado a otro equipo.', 'INCIDENT_NOT_VISIBLE');
    }
    if (input.expectedStatus && input.expectedStatus !== row.status) {
      throw conflict(
        'STATUS_CHANGED',
        `El incidente ya está en «${STATUS_LABEL[row.status]}». Revisa el estado actual antes de continuar.`,
        { status: row.status },
      );
    }

    const allowed = allowedTransitions(access, actor);
    if (!allowed.includes(input.toStatus)) {
      if (actor.role === 'rescatista' && row.assigned_staff_id !== actor.id) {
        throw forbidden('Solo el rescatista asignado puede actualizar este incidente.', 'NOT_ASSIGNEE');
      }
      throw conflict(
        'INVALID_TRANSITION',
        `No se puede pasar de «${STATUS_LABEL[row.status]}» a «${STATUS_LABEL[input.toStatus]}».`,
        { status: row.status, allowed },
      );
    }

    let resolution: Resolution | null = null;
    if (input.toStatus === 'cerrado') {
      resolution = input.resolution ?? defaultResolution(row.status);
      const permitted = allowedResolutions(row.status, actor);
      if (!resolution || !permitted.includes(resolution)) {
        throw badRequest('Selecciona un resultado de cierre válido.', { allowed: permitted });
      }
    }

    await execute(
      conn,
      `UPDATE incidents
          SET status = ?, version = version + 1,
              closed_at = IF(? = 'cerrado', UTC_TIMESTAMP(3), closed_at),
              resolution = COALESCE(?, resolution)
        WHERE id = ?`,
      [input.toStatus, input.toStatus, resolution, row.id],
    );
    const parts = [resolution ? RESOLUTION_LABEL[resolution] : null, input.note].filter(Boolean);
    await insertEvent(conn, {
      incidentId: row.id,
      type: input.toStatus === 'cerrado' ? 'cierre' : 'estado',
      from: row.status,
      to: input.toStatus,
      actorType: actor.role,
      actorStaffId: actor.id,
      note: parts.length > 0 ? parts.join(' · ') : null,
      actionId: input.actionId,
    });
    return { id: row.id, replayed: false };
  });
}

export const assignSchema = z.object({
  staffId: z.number().int().positive(),
  note: optionalText(500),
  actionId: z.uuid(),
});

export async function assignIncident(db: Pool, folio: string, actor: Actor, input: z.infer<typeof assignSchema>) {
  if (actor.role !== 'administrador') throw forbidden();

  return runAction(db, folio, actor, async (conn) => {
    const row = await lockIncident(conn, folio);
    if (await findRecordedAction(conn, input.actionId, row.id)) return { id: row.id, replayed: true };
    if (row.status === 'cerrado') throw conflict('INCIDENT_CLOSED', 'El incidente ya está cerrado.');

    const target = await selectOne<
      RowDataPacket & { id: number; display_name: string; team_id: string | null; role: string; is_active: number }
    >(conn, 'SELECT id, display_name, team_id, role, is_active FROM staff WHERE id = ?', [input.staffId]);
    if (!target || target.role !== 'rescatista' || !target.is_active) {
      throw badRequest('Selecciona una cuenta de rescatista activa.');
    }
    if (row.assigned_staff_id === target.id) return { id: row.id, replayed: true };

    const nextStatus: IncidentStatus = row.status === 'nueva' ? 'recibido' : row.status;
    await execute(
      conn,
      `UPDATE incidents
          SET assigned_staff_id = ?, assigned_team_id = ?, status = ?,
              accepted_at = COALESCE(accepted_at, UTC_TIMESTAMP(3)), version = version + 1
        WHERE id = ?`,
      [target.id, target.team_id, nextStatus, row.id],
    );
    const parts = [`Asignado a ${target.display_name}`, input.note].filter(Boolean);
    await insertEvent(conn, {
      incidentId: row.id,
      type: 'asignado',
      from: row.status,
      to: nextStatus,
      actorType: 'administrador',
      actorStaffId: actor.id,
      note: parts.join(' · '),
      actionId: input.actionId,
    });
    return { id: row.id, replayed: false };
  });
}

export const panelIncidentSchema = z.object({
  title: text(3, 140),
  category: z.enum(CATEGORIES),
  priority: z.enum(PRIORITIES),
  zoneLabel: optionalText(160),
  description: optionalText(1000),
  trailId: z.string().trim().max(60).nullish(),
  pointId: z.string().trim().max(60).nullish(),
});

/** Incident reported by phone or radio and captured from the admin panel (A03). */
export async function createPanelIncident(db: Pool, actor: Actor, input: z.infer<typeof panelIncidentSchema>) {
  if (actor.role !== 'administrador') throw forbidden();
  const reference = await resolveReference(db, input.pointId ? 'point' : input.trailId ? 'trail' : null, input.pointId ?? input.trailId ?? null);
  const zone = input.zoneLabel ?? reference?.name ?? 'Zona por confirmar';

  const id = await withTransaction(db, async (conn) => {
    const result = await execute(
      conn,
      `INSERT INTO incidents
         (source, channel, title, summary, category, priority, status, description, zone_label,
          trail_id, point_id, reported_at, received_at, created_by_staff_id)
       VALUES ('panel', 'panel', ?, ?, ?, ?, 'nueva', ?, ?, ?, ?, UTC_TIMESTAMP(3), UTC_TIMESTAMP(3), ?)`,
      [
        input.title,
        `${input.title} · ${zone}`.slice(0, 200),
        input.category,
        input.priority,
        input.description,
        zone,
        reference?.type === 'trail' ? reference.id : null,
        reference?.type === 'point' ? reference.id : null,
        actor.id,
      ],
    );
    await execute(conn, 'UPDATE incidents SET folio = ? WHERE id = ?', [folioFor(result.insertId), result.insertId]);
    await insertEvent(conn, {
      incidentId: result.insertId,
      type: 'creado',
      from: null,
      to: 'nueva',
      actorType: 'administrador',
      actorStaffId: actor.id,
      note: 'Reporte capturado desde el panel de administración',
      actionId: null,
    });
    return result.insertId;
  });
  return getIncidentById(db, id, actor);
}

async function resolveReference(
  db: Queryable,
  type: 'trail' | 'point' | null,
  id: string | null,
): Promise<{ type: 'trail' | 'point'; id: string; name: string } | null> {
  if (!type || !id) return null;
  const table = type === 'trail' ? 'trails' : 'points_of_interest';
  const row = await selectOne<RowDataPacket & { id: string; name: string }>(db, `SELECT id, name FROM ${table} WHERE id = ?`, [id]);
  return row ? { type, id: row.id, name: row.name } : null;
}

export const visitorSosSchema = z.object({
  clientRequestId: z.uuid(),
  reportSecret: z.string().min(32).max(128).regex(/^[A-Za-z0-9_-]+$/),
  createdAt: z.iso.datetime(),
  description: optionalText(500),
  reference: z
    .object({
      type: z.enum(['trail', 'point']),
      id: z.string().trim().min(1).max(60),
      name: z.string().trim().max(160).optional(),
      isManual: z.boolean(),
    })
    .nullish(),
  location: z
    .object({
      latitude: z.number().min(-90).max(90),
      longitude: z.number().min(-180).max(180),
      accuracyM: z.number().min(0).max(100000).nullish(),
      capturedAt: z.iso.datetime().nullish(),
      source: z.enum(['gps', 'ultima_conocida']),
    })
    .nullish(),
  appVersion: z.string().max(40).nullish(),
});

export type VisitorSosInput = z.infer<typeof visitorSosSchema>;

function shorten(value: string, max: number): string {
  return value.length <= max ? value : `${value.slice(0, max - 1).trimEnd()}…`;
}

/**
 * Stores an SOS request from the visitor app. The client UUID is unique in the
 * database: a retry of a request that was already stored (for example, after the
 * response was lost) returns the same folio instead of creating a duplicate.
 */
export async function createVisitorIncident(
  db: Pool,
  input: VisitorSosInput,
): Promise<{ created: boolean; report: VisitorReportDto }> {
  const settings = await loadSettings(db);
  const secretHash = sha256Hex(input.reportSecret);
  const reference = input.reference ? await resolveReference(db, input.reference.type, input.reference.id) : null;
  const referenceName = reference?.name ?? input.reference?.name ?? null;

  // The device clock may be ahead; the original time is kept unless it is in the future.
  const now = Date.now();
  const createdAt = new Date(input.createdAt);
  const reportedAt = createdAt.getTime() > now ? new Date(now) : createdAt;

  const location = input.location ?? null;
  const zone = referenceName ?? (location ? 'Coordenadas GPS del visitante' : 'Sin referencia');
  const summary = input.description ? `${shorten(input.description, 90)} · ${zone}` : `Solicitud de ayuda · ${zone}`;
  const locationNote = location
    ? `Ubicación ${location.source === 'gps' ? 'GPS' : 'aproximada (última conocida)'}${
        location.accuracyM ? ` ±${Math.round(location.accuracyM)} m` : ''
      }`
    : 'Sin ubicación GPS';

  try {
    const id = await withTransaction(db, async (conn) => {
      const result = await execute(
        conn,
        `INSERT INTO incidents
           (client_request_id, report_secret_hash, source, channel, title, summary, category, priority, status,
            description, zone_label, trail_id, point_id, reference_is_manual,
            latitude, longitude, accuracy_m, location_captured_at, location_source,
            reported_at, received_at)
         VALUES (?, ?, 'visitante', 'http_lan', 'Solicitud de ayuda (SOS)', ?, 'otro', ?, 'nueva',
                 ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(3))`,
        [
          input.clientRequestId,
          secretHash,
          summary.slice(0, 200),
          settings.sosDefaultPriority,
          input.description,
          zone.slice(0, 160),
          reference?.type === 'trail' ? reference.id : null,
          reference?.type === 'point' ? reference.id : null,
          input.reference?.isManual ? 1 : 0,
          location?.latitude ?? null,
          location?.longitude ?? null,
          location?.accuracyM ?? null,
          location?.capturedAt ? new Date(location.capturedAt) : null,
          location?.source ?? 'ninguna',
          reportedAt,
        ],
      );
      await execute(conn, 'UPDATE incidents SET folio = ? WHERE id = ?', [folioFor(result.insertId), result.insertId]);
      await insertEvent(conn, {
        incidentId: result.insertId,
        type: 'creado',
        from: null,
        to: 'nueva',
        actorType: 'visitante',
        actorStaffId: null,
        note: `Solicitud recibida por el servidor · ${locationNote}`,
        actionId: null,
      });
      return result.insertId;
    });
    return { created: true, report: await loadVisitorReport(db, id) };
  } catch (error) {
    if (!isDuplicateKey(error, 'uq_incidents_client_request')) throw error;
  }

  const existing = await selectOne<RowDataPacket & { id: number; report_secret_hash: string | null }>(
    db,
    'SELECT id, report_secret_hash FROM incidents WHERE client_request_id = ?',
    [input.clientRequestId],
  );
  if (!existing || !existing.report_secret_hash || !sameDigest(existing.report_secret_hash, secretHash)) {
    throw conflict('REQUEST_ID_IN_USE', 'Este identificador ya pertenece a otra solicitud.');
  }
  return { created: false, report: await loadVisitorReport(db, existing.id) };
}

async function loadVisitorReport(db: Queryable, id: number): Promise<VisitorReportDto> {
  const row = await selectOne<
    RowDataPacket & {
      client_request_id: string;
      folio: string;
      status: IncidentStatus;
      is_test: number;
      received_at: Date;
      accepted_at: Date | null;
      closed_at: Date | null;
      updated_at: Date;
      assigned_staff_id: number | null;
      team_name: string | null;
    }
  >(
    db,
    `SELECT i.client_request_id, i.folio, i.status, i.is_test, i.received_at, i.accepted_at, i.closed_at,
            i.updated_at, i.assigned_staff_id, t.name AS team_name
       FROM incidents i LEFT JOIN teams t ON t.id = i.assigned_team_id
      WHERE i.id = ?`,
    [id],
  );
  if (!row) throw notFound('No encontramos esa solicitud.');

  const events = await selectRows<RowDataPacket & { to_status: IncidentStatus; created_at: Date }>(
    db,
    `SELECT to_status, MIN(created_at) AS created_at
       FROM incident_events
      WHERE incident_id = ? AND to_status IS NOT NULL
      GROUP BY to_status
      ORDER BY MIN(created_at)`,
    [id],
  );

  return {
    clientRequestId: row.client_request_id,
    folio: row.folio,
    status: row.status,
    isTest: Boolean(row.is_test),
    receivedAt: row.received_at.toISOString(),
    acceptedAt: iso(row.accepted_at),
    closedAt: iso(row.closed_at),
    assigneeLabel: row.assigned_staff_id ? row.team_name ?? 'Un rescatista' : null,
    timeline: events.map((event) => ({ status: event.to_status, at: event.created_at.toISOString() })),
    updatedAt: row.updated_at.toISOString(),
  };
}

/** Status lookup for the visitor. Requires the private secret, never just the folio. */
export async function getVisitorReport(db: Pool, clientRequestId: string, secret: string): Promise<VisitorReportDto> {
  const row = await selectOne<RowDataPacket & { id: number; report_secret_hash: string | null }>(
    db,
    'SELECT id, report_secret_hash FROM incidents WHERE client_request_id = ?',
    [clientRequestId],
  );
  // Same answer for "does not exist" and "wrong secret", so ids cannot be probed.
  if (!row || !row.report_secret_hash || !sameDigest(row.report_secret_hash, sha256Hex(secret))) {
    throw notFound('No encontramos esa solicitud.');
  }
  return loadVisitorReport(db, row.id);
}
