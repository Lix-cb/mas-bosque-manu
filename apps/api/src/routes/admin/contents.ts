import { Router } from 'express';
import { z } from 'zod';

import { execute, selectOne, selectRows, type Pool, type RowDataPacket } from '../../db/pool.ts';
import { notFound } from '../../lib/errors.ts';
import { slugify, uniqueSlug } from '../../lib/slug.ts';
import { optionalText, parse, text } from '../../lib/validation.ts';
import { audit } from '../../services/audit.ts';
import { clientIp, getAuth } from '../../services/auth.ts';
import { recordContentRelease } from '../../services/content-pack.ts';

const icon = z.enum(['signpost', 'water', 'battery', 'weather', 'shield', 'map', 'alert', 'folder']);
const placement = z.enum(['lista', 'destacado']);
const status = z.enum(['borrador', 'publicado', 'retirado']);

const createSchema = z.object({
  title: text(3, 140),
  summary: optionalText(200),
  body: optionalText(4000),
  icon: icon.default('folder'),
  placement: placement.default('lista'),
  status: status.default('borrador'),
});

const updateSchema = z.object({
  title: text(3, 140).optional(),
  summary: optionalText(200).optional(),
  body: optionalText(4000).optional(),
  icon: icon.optional(),
  placement: placement.optional(),
  status: status.optional(),
  sortOrder: z.number().int().min(0).max(100000).optional(),
});

type ContentRow = RowDataPacket & {
  id: number;
  slug: string;
  title: string;
  summary: string;
  body: string;
  icon: z.infer<typeof icon>;
  placement: z.infer<typeof placement>;
  status: z.infer<typeof status>;
  sort_order: number;
  revision: number;
  published_at: Date | null;
  updated_at: Date;
  updated_by_name: string | null;
};

function toContent(row: ContentRow) {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    body: row.body,
    icon: row.icon,
    placement: row.placement,
    status: row.status,
    sortOrder: row.sort_order,
    revision: row.revision,
    publishedAt: row.published_at ? row.published_at.toISOString() : null,
    updatedAt: row.updated_at.toISOString(),
    updatedBy: row.updated_by_name,
  };
}

const SELECT = `
  SELECT c.*, s.display_name AS updated_by_name
    FROM safety_contents c LEFT JOIN staff s ON s.id = c.updated_by`;

/** Safety content (A06). Only published items reach the visitor content pack. */
export function contentsRouter(db: Pool): Router {
  const router = Router();

  async function load(id: number) {
    const row = await selectOne<ContentRow>(db, `${SELECT} WHERE c.id = ?`, [id]);
    if (!row) throw notFound('No encontramos ese contenido.');
    return toContent(row);
  }

  router.get('/contents', async (_req, res) => {
    const rows = await selectRows<ContentRow>(db, `${SELECT} ORDER BY c.status = 'retirado', c.sort_order, c.title`);
    res.json({ items: rows.map(toContent) });
  });

  router.post('/contents', async (req, res) => {
    const { actor } = getAuth(res);
    const input = parse(createSchema, req.body);
    const slug = await uniqueSlug(db, 'safety_contents', 'slug', slugify(input.title));
    const result = await execute(
      db,
      `INSERT INTO safety_contents (slug, title, summary, body, icon, placement, status, sort_order, published_at, updated_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, (SELECT COALESCE(MAX(sort_order), 0) + 10 FROM safety_contents c2),
               IF(? = 'publicado', UTC_TIMESTAMP(3), NULL), ?)`,
      [
        slug,
        input.title,
        input.summary ?? '',
        input.body ?? '',
        input.icon,
        input.placement,
        input.status,
        input.status,
        actor.id,
      ],
    );
    await audit(db, {
      actorStaffId: actor.id,
      action: input.status === 'publicado' ? 'contenido.publicado' : 'contenido.borrador',
      entityType: 'content',
      entityId: result.insertId,
      detail: input.title,
      ip: clientIp(req),
    });
    await recordContentRelease(db, actor.id);
    res.status(201).json({ content: await load(result.insertId) });
  });

  router.patch('/contents/:id', async (req, res) => {
    const { actor } = getAuth(res);
    const id = parse(z.coerce.number().int().positive(), req.params.id);
    const input = parse(updateSchema, req.body);
    const current = await load(id);
    const nextStatus = input.status ?? current.status;
    // Decided here because MySQL evaluates UPDATE assignments left to right.
    const publishingNow = nextStatus === 'publicado' && (current.status !== 'publicado' || !current.publishedAt);
    await execute(
      db,
      `UPDATE safety_contents
          SET title = ?, summary = ?, body = ?, icon = ?, placement = ?, status = ?, sort_order = ?,
              revision = revision + 1,
              published_at = IF(?, UTC_TIMESTAMP(3), published_at),
              updated_by = ?
        WHERE id = ?`,
      [
        input.title ?? current.title,
        input.summary === undefined ? current.summary : input.summary ?? '',
        input.body === undefined ? current.body : input.body ?? '',
        input.icon ?? current.icon,
        input.placement ?? current.placement,
        nextStatus,
        input.sortOrder ?? current.sortOrder,
        publishingNow,
        actor.id,
        id,
      ],
    );
    await audit(db, {
      actorStaffId: actor.id,
      action: nextStatus !== current.status ? `contenido.${nextStatus}` : 'contenido.edicion',
      entityType: 'content',
      entityId: id,
      detail: input.title ?? current.title,
      ip: clientIp(req),
    });
    await recordContentRelease(db, actor.id);
    res.json({ content: await load(id) });
  });

  return router;
}
