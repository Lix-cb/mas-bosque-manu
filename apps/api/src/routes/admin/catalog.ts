import { Router } from 'express';
import { z } from 'zod';

import { execute, selectOne, selectRows, withTransaction, type Pool, type RowDataPacket } from '../../db/pool.ts';
import { badRequest, conflict, notFound } from '../../lib/errors.ts';
import { slugify, uniqueSlug } from '../../lib/slug.ts';
import { mapPosition, optionalText, parse, text } from '../../lib/validation.ts';
import { audit } from '../../services/audit.ts';
import { clientIp, getAuth } from '../../services/auth.ts';
import { POINT_KINDS, buildContentPack, recordContentRelease, type PointKind } from '../../services/content-pack.ts';
import { isNearForest } from '../../services/geo.ts';

const publication = z.enum(['borrador', 'publicado', 'retirado']);

// WGS84 coordinates set from the admin map. null clears them.
const latitude = z.number().min(-90).max(90).nullish().transform((value) => value ?? null);
const longitude = z.number().min(-180).max(180).nullish().transform((value) => value ?? null);

/** Both coordinates or none, and close to the forest (catches swapped signs and typos). */
function checkCoordinates(lat: number | null, lng: number | null): void {
  if ((lat === null) !== (lng === null)) {
    throw badRequest('Indica latitud y longitud juntas, o deja ambas vacías.');
  }
  if (lat !== null && lng !== null && !isNearForest(lat, lng)) {
    throw badRequest('La coordenada está fuera del área del Bosque La Primavera. Revisa el signo y los dígitos.');
  }
}

const trailFields = {
  name: text(3, 120),
  summary: optionalText(200),
  description: optionalText(4000),
  difficulty: z.enum(['baja', 'media', 'alta']).nullish().transform((value) => value ?? null),
  distanceLabel: optionalText(60),
  durationLabel: optionalText(60),
  mapX: mapPosition,
  mapY: mapPosition,
  latitude,
  longitude,
  status: publication,
};

const createTrailSchema = z.object({ ...trailFields, status: publication.default('borrador') });
const updateTrailSchema = z.object(trailFields).partial();

const kitSchema = z.object({
  contents: text(3, 2000),
  positionLabel: optionalText(160),
  nearbyLabel: optionalText(160),
  stockStatus: z.enum(['sin_confirmar', 'verificado', 'incompleto']).default('sin_confirmar'),
});

const pointFields = {
  name: text(3, 120),
  category: z.enum(['lugar', 'senal']),
  kind: z.enum(POINT_KINDS),
  summary: optionalText(200),
  description: optionalText(4000),
  trailId: z.string().trim().max(60).nullish().transform((value) => value || null),
  mapX: mapPosition,
  mapY: mapPosition,
  latitude,
  longitude,
  status: publication,
  kit: kitSchema.nullish(),
};

const createPointSchema = z.object({ ...pointFields, status: publication.default('borrador') });
const updatePointSchema = z.object(pointFields).partial();

// Drafts chosen in the panel's confirmation; ids published meanwhile are skipped.
const publishDraftsSchema = z.object({
  trails: z.array(z.string().trim().min(1).max(60)).max(200).default([]),
  points: z.array(z.string().trim().min(1).max(60)).max(500).default([]),
});

/** A sign belongs to the "Señales" layer and only a sign does. */
function checkKind(category: 'lugar' | 'senal', kind: PointKind): void {
  if (category === 'senal' && kind !== 'senal') throw badRequest('Una señal debe ser de tipo «señal».');
  if (category === 'lugar' && kind === 'senal') throw badRequest('Las señales van en la capa «Señales».');
}

type TrailRow = RowDataPacket & {
  id: string;
  name: string;
  summary: string;
  description: string;
  difficulty: 'baja' | 'media' | 'alta' | null;
  distance_label: string | null;
  duration_label: string | null;
  map_x: number | null;
  map_y: number | null;
  latitude: number | null;
  longitude: number | null;
  status: 'borrador' | 'publicado' | 'retirado';
  sort_order: number;
  updated_at: Date;
  incident_count: number;
};

type PointRow = RowDataPacket & {
  id: string;
  trail_id: string | null;
  category: 'lugar' | 'senal';
  kind: PointKind;
  name: string;
  summary: string;
  description: string;
  map_x: number | null;
  map_y: number | null;
  latitude: number | null;
  longitude: number | null;
  status: 'borrador' | 'publicado' | 'retirado';
  sort_order: number;
  updated_at: Date;
  incident_count: number;
  kit_contents: string | null;
  position_label: string | null;
  nearby_label: string | null;
  stock_status: 'sin_confirmar' | 'verificado' | 'incompleto' | null;
  last_checked_at: Date | null;
};

function toTrail(row: TrailRow) {
  return {
    id: row.id,
    name: row.name,
    summary: row.summary,
    description: row.description,
    difficulty: row.difficulty,
    distanceLabel: row.distance_label,
    durationLabel: row.duration_label,
    mapX: row.map_x,
    mapY: row.map_y,
    latitude: row.latitude,
    longitude: row.longitude,
    status: row.status,
    sortOrder: row.sort_order,
    updatedAt: row.updated_at.toISOString(),
    incidentCount: Number(row.incident_count),
  };
}

function toPoint(row: PointRow) {
  return {
    id: row.id,
    trailId: row.trail_id,
    category: row.category,
    kind: row.kind,
    name: row.name,
    summary: row.summary,
    description: row.description,
    mapX: row.map_x,
    mapY: row.map_y,
    latitude: row.latitude,
    longitude: row.longitude,
    status: row.status,
    sortOrder: row.sort_order,
    updatedAt: row.updated_at.toISOString(),
    incidentCount: Number(row.incident_count),
    kit:
      row.kit_contents !== null
        ? {
            contents: row.kit_contents,
            positionLabel: row.position_label ?? '',
            nearbyLabel: row.nearby_label ?? '',
            stockStatus: row.stock_status ?? 'sin_confirmar',
            lastCheckedAt: row.last_checked_at ? row.last_checked_at.toISOString() : null,
          }
        : null,
  };
}

const TRAIL_SELECT = `
  SELECT t.*, (SELECT COUNT(*) FROM incidents i WHERE i.trail_id = t.id) AS incident_count
    FROM trails t`;

const POINT_SELECT = `
  SELECT p.*, (SELECT COUNT(*) FROM incidents i WHERE i.point_id = p.id) AS incident_count,
         k.contents AS kit_contents, k.position_label, k.nearby_label, k.stock_status, k.last_checked_at
    FROM points_of_interest p
    LEFT JOIN kits k ON k.point_id = p.id`;

/**
 * Trails, places, signs and kits (A05). Records are retired instead of deleted, so
 * incidents that reference them keep their history.
 */
export function catalogRouter(db: Pool): Router {
  const router = Router();

  async function loadTrail(id: string) {
    const row = await selectOne<TrailRow>(db, `${TRAIL_SELECT} WHERE t.id = ?`, [id]);
    if (!row) throw notFound('No encontramos esa ruta.');
    return toTrail(row);
  }

  async function loadPoint(id: string) {
    const row = await selectOne<PointRow>(db, `${POINT_SELECT} WHERE p.id = ?`, [id]);
    if (!row) throw notFound('No encontramos ese punto.');
    return toPoint(row);
  }

  async function assertTrail(id: string | null) {
    if (!id) return;
    const row = await selectOne<RowDataPacket>(db, 'SELECT 1 FROM trails WHERE id = ?', [id]);
    if (!row) throw badRequest('La ruta seleccionada no existe.');
  }

  const idParam = (value: string) => parse(z.string().trim().min(1).max(60), value);

  router.get('/catalog', async (_req, res) => {
    const trails = await selectRows<TrailRow>(db, `${TRAIL_SELECT} ORDER BY t.status = 'retirado', t.sort_order, t.name`);
    const points = await selectRows<PointRow>(
      db,
      `${POINT_SELECT} ORDER BY p.status = 'retirado', p.category, p.sort_order, p.name`,
    );
    // What the visitor app downloads right now.
    const pack = await buildContentPack(db);
    res.json({
      trails: trails.map(toTrail),
      points: points.map(toPoint),
      release: { version: pack.version, publishedAt: pack.publishedAt },
    });
  });

  router.post('/trails', async (req, res) => {
    const { actor } = getAuth(res);
    const input = parse(createTrailSchema, req.body);
    checkCoordinates(input.latitude, input.longitude);
    const id = await uniqueSlug(db, 'trails', 'id', `ruta-${slugify(input.name)}`.slice(0, 54));
    await execute(
      db,
      `INSERT INTO trails (id, name, summary, description, difficulty, distance_label, duration_label,
                           map_x, map_y, latitude, longitude, status, sort_order, updated_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, (SELECT COALESCE(MAX(sort_order), 0) + 10 FROM trails t2), ?)`,
      [
        id,
        input.name,
        input.summary ?? '',
        input.description ?? '',
        input.difficulty,
        input.distanceLabel,
        input.durationLabel,
        input.mapX,
        input.mapY,
        input.latitude,
        input.longitude,
        input.status,
        actor.id,
      ],
    );
    await audit(db, { actorStaffId: actor.id, action: 'ruta.alta', entityType: 'trail', entityId: id, detail: input.name, ip: clientIp(req) });
    const release = await recordContentRelease(db, actor.id);
    res.status(201).json({ trail: await loadTrail(id), release });
  });

  router.patch('/trails/:id', async (req, res) => {
    const { actor } = getAuth(res);
    const id = idParam(req.params.id);
    const input = parse(updateTrailSchema, req.body);
    const current = await loadTrail(id);
    const nextLat = input.latitude === undefined ? current.latitude : input.latitude;
    const nextLng = input.longitude === undefined ? current.longitude : input.longitude;
    checkCoordinates(nextLat, nextLng);
    await execute(
      db,
      `UPDATE trails SET name = ?, summary = ?, description = ?, difficulty = ?, distance_label = ?,
                         duration_label = ?, map_x = ?, map_y = ?, latitude = ?, longitude = ?, status = ?,
                         updated_by = ?
        WHERE id = ?`,
      [
        input.name ?? current.name,
        input.summary === undefined ? current.summary : input.summary ?? '',
        input.description === undefined ? current.description : input.description ?? '',
        input.difficulty === undefined ? current.difficulty : input.difficulty,
        input.distanceLabel === undefined ? current.distanceLabel : input.distanceLabel,
        input.durationLabel === undefined ? current.durationLabel : input.durationLabel,
        input.mapX === undefined ? current.mapX : input.mapX,
        input.mapY === undefined ? current.mapY : input.mapY,
        nextLat,
        nextLng,
        input.status ?? current.status,
        actor.id,
        id,
      ],
    );
    await audit(db, {
      actorStaffId: actor.id,
      action: input.status && input.status !== current.status ? `ruta.${input.status}` : 'ruta.edicion',
      entityType: 'trail',
      entityId: id,
      detail: current.name,
      ip: clientIp(req),
    });
    const release = await recordContentRelease(db, actor.id);
    res.json({ trail: await loadTrail(id), release });
  });

  // Points that mention the trail stay, without a trail (the foreign key sets it to NULL).
  router.delete('/trails/:id', async (req, res) => {
    const { actor } = getAuth(res);
    const id = idParam(req.params.id);
    const current = await loadTrail(id);
    if (current.incidentCount > 0) {
      throw conflict(
        'TRAIL_IN_USE',
        `«${current.name}» aparece en ${current.incidentCount} incidentes. Retírala para quitarla del mapa sin perder ese historial.`,
      );
    }
    await execute(db, 'DELETE FROM trails WHERE id = ?', [id]);
    await audit(db, { actorStaffId: actor.id, action: 'ruta.eliminada', entityType: 'trail', entityId: id, detail: current.name, ip: clientIp(req) });
    const release = await recordContentRelease(db, actor.id);
    res.json({ deleted: id, release });
  });

  router.post('/points', async (req, res) => {
    const { actor } = getAuth(res);
    const input = parse(createPointSchema, req.body);
    if (input.kind === 'kit' && !input.kit) throw badRequest('Describe el contenido del kit.');
    checkKind(input.category, input.kind);
    await assertTrail(input.trailId);
    checkCoordinates(input.latitude, input.longitude);

    const prefix = input.kind === 'kit' ? 'kit' : input.category === 'senal' ? 'senal' : 'lugar';
    const id = await uniqueSlug(db, 'points_of_interest', 'id', `${prefix}-${slugify(input.name)}`.slice(0, 54));
    await withTransaction(db, async (conn) => {
      await execute(
        conn,
        `INSERT INTO points_of_interest (id, trail_id, category, kind, name, summary, description, map_x, map_y,
                                         latitude, longitude, status, sort_order, updated_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, (SELECT COALESCE(MAX(sort_order), 0) + 10 FROM points_of_interest p2), ?)`,
        [
          id,
          input.trailId,
          input.category,
          input.kind,
          input.name,
          input.summary ?? '',
          input.description ?? '',
          input.mapX,
          input.mapY,
          input.latitude,
          input.longitude,
          input.status,
          actor.id,
        ],
      );
      if (input.kind === 'kit' && input.kit) {
        await execute(
          conn,
          'INSERT INTO kits (point_id, contents, position_label, nearby_label, stock_status) VALUES (?, ?, ?, ?, ?)',
          [id, input.kit.contents, input.kit.positionLabel ?? '', input.kit.nearbyLabel ?? '', input.kit.stockStatus],
        );
      }
    });
    await audit(db, { actorStaffId: actor.id, action: 'punto.alta', entityType: 'point', entityId: id, detail: input.name, ip: clientIp(req) });
    const release = await recordContentRelease(db, actor.id);
    res.status(201).json({ point: await loadPoint(id), release });
  });

  router.patch('/points/:id', async (req, res) => {
    const { actor } = getAuth(res);
    const id = idParam(req.params.id);
    const input = parse(updatePointSchema, req.body);
    const current = await loadPoint(id);
    const kind = input.kind ?? current.kind;
    const category = input.category ?? current.category;
    checkKind(category, kind);
    if (input.trailId !== undefined) await assertTrail(input.trailId);
    if (kind === 'kit' && !current.kit && !input.kit) throw badRequest('Describe el contenido del kit.');
    const nextLat = input.latitude === undefined ? current.latitude : input.latitude;
    const nextLng = input.longitude === undefined ? current.longitude : input.longitude;
    checkCoordinates(nextLat, nextLng);

    await withTransaction(db, async (conn) => {
      await execute(
        conn,
        `UPDATE points_of_interest
            SET trail_id = ?, category = ?, kind = ?, name = ?, summary = ?, description = ?,
                map_x = ?, map_y = ?, latitude = ?, longitude = ?, status = ?, updated_by = ?
          WHERE id = ?`,
        [
          input.trailId === undefined ? current.trailId : input.trailId,
          category,
          kind,
          input.name ?? current.name,
          input.summary === undefined ? current.summary : input.summary ?? '',
          input.description === undefined ? current.description : input.description ?? '',
          input.mapX === undefined ? current.mapX : input.mapX,
          input.mapY === undefined ? current.mapY : input.mapY,
          nextLat,
          nextLng,
          input.status ?? current.status,
          actor.id,
          id,
        ],
      );
      if (kind === 'kit' && input.kit) {
        await execute(
          conn,
          `INSERT INTO kits (point_id, contents, position_label, nearby_label, stock_status, last_checked_at)
           VALUES (?, ?, ?, ?, ?, IF(? = 'verificado', UTC_TIMESTAMP(3), NULL))
           ON DUPLICATE KEY UPDATE contents = VALUES(contents), position_label = VALUES(position_label),
             nearby_label = VALUES(nearby_label), stock_status = VALUES(stock_status),
             last_checked_at = IF(VALUES(stock_status) = 'verificado', UTC_TIMESTAMP(3), kits.last_checked_at)`,
          [id, input.kit.contents, input.kit.positionLabel ?? '', input.kit.nearbyLabel ?? '', input.kit.stockStatus, input.kit.stockStatus],
        );
      }
    });
    await audit(db, {
      actorStaffId: actor.id,
      action: input.status && input.status !== current.status ? `punto.${input.status}` : 'punto.edicion',
      entityType: 'point',
      entityId: id,
      detail: current.name,
      ip: clientIp(req),
    });
    const release = await recordContentRelease(db, actor.id);
    res.json({ point: await loadPoint(id), release });
  });

  // A point mentioned by incidents can only be retired, so their history keeps it.
  router.delete('/points/:id', async (req, res) => {
    const { actor } = getAuth(res);
    const id = idParam(req.params.id);
    const current = await loadPoint(id);
    if (current.incidentCount > 0) {
      throw conflict(
        'POINT_IN_USE',
        `«${current.name}» aparece en ${current.incidentCount} incidentes. Retíralo para quitarlo del mapa sin perder ese historial.`,
      );
    }
    // The kit row goes with it (ON DELETE CASCADE).
    await execute(db, 'DELETE FROM points_of_interest WHERE id = ?', [id]);
    await audit(db, { actorStaffId: actor.id, action: 'punto.eliminado', entityType: 'point', entityId: id, detail: current.name, ip: clientIp(req) });
    const release = await recordContentRelease(db, actor.id);
    res.json({ deleted: id, release });
  });

  // "Publicar cambios": every draft the admin confirmed becomes visible to visitors at once.
  router.post('/catalog/publish', async (req, res) => {
    const { actor } = getAuth(res);
    const input = parse(publishDraftsSchema, req.body);
    if (input.trails.length === 0 && input.points.length === 0) throw badRequest('No hay borradores seleccionados.');
    const published: { type: 'trail' | 'point'; id: string; name: string }[] = [];
    await withTransaction(db, async (conn) => {
      for (const [table, type, ids] of [
        ['trails', 'trail', input.trails],
        ['points_of_interest', 'point', input.points],
      ] as const) {
        if (ids.length === 0) continue;
        const rows = await selectRows<RowDataPacket & { id: string; name: string }>(
          conn,
          `SELECT id, name FROM ${table} WHERE status = 'borrador' AND id IN (?) FOR UPDATE`,
          [ids],
        );
        if (rows.length === 0) continue;
        await execute(conn, `UPDATE ${table} SET status = 'publicado', updated_by = ? WHERE status = 'borrador' AND id IN (?)`, [
          actor.id,
          rows.map((row) => row.id),
        ]);
        published.push(...rows.map((row) => ({ type, id: row.id, name: row.name })));
      }
    });
    for (const item of published) {
      await audit(db, {
        actorStaffId: actor.id,
        action: item.type === 'trail' ? 'ruta.publicado' : 'punto.publicado',
        entityType: item.type,
        entityId: item.id,
        detail: item.name,
        ip: clientIp(req),
      });
    }
    const release = await recordContentRelease(db, actor.id);
    res.json({ published, release });
  });

  return router;
}
