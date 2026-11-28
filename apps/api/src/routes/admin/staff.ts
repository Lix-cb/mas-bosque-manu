import { Router } from 'express';
import { z } from 'zod';

import { execute, isDuplicateKey, selectOne, selectRows, type Pool, type RowDataPacket } from '../../db/pool.ts';
import { badRequest, conflict, notFound } from '../../lib/errors.ts';
import { hashPassword } from '../../lib/passwords.ts';
import { slugify, uniqueSlug } from '../../lib/slug.ts';
import { optionalText, parse, text } from '../../lib/validation.ts';
import { audit } from '../../services/audit.ts';
import { clientIp, getAuth, revokeAllSessions } from '../../services/auth.ts';

type StaffRow = RowDataPacket & {
  id: number;
  email: string;
  display_name: string;
  role: 'administrador' | 'rescatista';
  team_id: string | null;
  team_name: string | null;
  availability: 'en_turno' | 'ocupado' | 'fuera_de_turno';
  is_active: number;
  last_login_at: Date | null;
  open_assignments: number;
};

type TeamRow = RowDataPacket & {
  id: string;
  name: string;
  note: string;
  availability: 'en_linea' | 'ocupado' | 'inactivo' | 'gestion';
  is_active: number;
  members: number;
  open_incidents: number;
};

const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(190)
  .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Escribe un correo válido.');
const password = z.string().min(8, 'La contraseña necesita al menos 8 caracteres.').max(200);
const role = z.enum(['administrador', 'rescatista']);
const availability = z.enum(['en_turno', 'ocupado', 'fuera_de_turno']);
const teamAvailability = z.enum(['en_linea', 'ocupado', 'inactivo', 'gestion']);
const teamId = z.string().trim().max(40).nullish().transform((value) => value || null);

const createStaffSchema = z.object({
  email,
  displayName: text(3, 120),
  role,
  teamId,
  password,
});

const updateStaffSchema = z.object({
  displayName: text(3, 120).optional(),
  role: role.optional(),
  teamId: teamId.optional(),
  availability: availability.optional(),
});

const createTeamSchema = z.object({
  name: text(3, 80),
  note: optionalText(160),
  availability: teamAvailability.default('en_linea'),
});

const updateTeamSchema = z.object({
  name: text(3, 80).optional(),
  note: optionalText(160).optional(),
  availability: teamAvailability.optional(),
  isActive: z.boolean().optional(),
});

function toStaff(row: StaffRow) {
  return {
    id: row.id,
    email: row.email,
    displayName: row.display_name,
    role: row.role,
    teamId: row.team_id,
    teamName: row.team_name,
    availability: row.availability,
    isActive: Boolean(row.is_active),
    lastLoginAt: row.last_login_at ? row.last_login_at.toISOString() : null,
    openAssignments: Number(row.open_assignments),
  };
}

const STAFF_SELECT = `
  SELECT s.id, s.email, s.display_name, s.role, s.team_id, t.name AS team_name, s.availability,
         s.is_active, s.last_login_at,
         (SELECT COUNT(*) FROM incidents i WHERE i.assigned_staff_id = s.id AND i.status <> 'cerrado') AS open_assignments
    FROM staff s LEFT JOIN teams t ON t.id = s.team_id`;

export function staffAdminRouter(db: Pool): Router {
  const router = Router();

  async function loadStaff(id: number) {
    const row = await selectOne<StaffRow>(db, `${STAFF_SELECT} WHERE s.id = ?`, [id]);
    if (!row) throw notFound('No encontramos esa cuenta.');
    return toStaff(row);
  }

  async function assertTeam(id: string | null | undefined) {
    if (!id) return;
    const team = await selectOne<RowDataPacket>(db, 'SELECT 1 FROM teams WHERE id = ?', [id]);
    if (!team) throw badRequest('El equipo seleccionado no existe.');
  }

  const staffId = (value: string) => parse(z.coerce.number().int().positive(), value);

  router.get('/staff', async (_req, res) => {
    const rows = await selectRows<StaffRow>(db, `${STAFF_SELECT} ORDER BY s.is_active DESC, s.role, s.display_name`);
    res.json({ items: rows.map(toStaff) });
  });

  router.post('/staff', async (req, res) => {
    const { actor } = getAuth(res);
    const input = parse(createStaffSchema, req.body);
    await assertTeam(input.teamId);
    try {
      const result = await execute(
        db,
        'INSERT INTO staff (email, display_name, role, team_id, password_hash) VALUES (?, ?, ?, ?, ?)',
        [input.email, input.displayName, input.role, input.teamId, await hashPassword(input.password)],
      );
      await audit(db, {
        actorStaffId: actor.id,
        action: 'personal.alta',
        entityType: 'staff',
        entityId: result.insertId,
        detail: `${input.displayName} (${input.role})`,
        ip: clientIp(req),
      });
      res.status(201).json({ staff: await loadStaff(result.insertId) });
    } catch (error) {
      if (isDuplicateKey(error, 'uq_staff_email')) throw conflict('EMAIL_IN_USE', 'Ya existe una cuenta con ese correo.');
      throw error;
    }
  });

  router.patch('/staff/:id', async (req, res) => {
    const { actor } = getAuth(res);
    const id = staffId(req.params.id);
    const input = parse(updateStaffSchema, req.body);
    const current = await loadStaff(id);
    if (input.teamId !== undefined) await assertTeam(input.teamId);
    if (id === actor.id && input.role && input.role !== current.role) {
      throw badRequest('No puedes cambiar el rol de tu propia cuenta.');
    }
    await execute(
      db,
      `UPDATE staff SET display_name = ?, role = ?, team_id = ?, availability = ? WHERE id = ?`,
      [
        input.displayName ?? current.displayName,
        input.role ?? current.role,
        input.teamId === undefined ? current.teamId : input.teamId,
        input.availability ?? current.availability,
        id,
      ],
    );
    // A role change must take effect immediately, so open sessions are closed.
    if (input.role && input.role !== current.role) await revokeAllSessions(db, id);
    await audit(db, {
      actorStaffId: actor.id,
      action: 'personal.edicion',
      entityType: 'staff',
      entityId: id,
      detail: Object.keys(input).join(', '),
      ip: clientIp(req),
    });
    res.json({ staff: await loadStaff(id) });
  });

  router.post('/staff/:id/deactivate', async (req, res) => {
    const { actor } = getAuth(res);
    const id = staffId(req.params.id);
    if (id === actor.id) throw badRequest('No puedes desactivar tu propia cuenta.');
    const current = await loadStaff(id);
    await execute(db, 'UPDATE staff SET is_active = 0 WHERE id = ?', [id]);
    await revokeAllSessions(db, id);
    await audit(db, {
      actorStaffId: actor.id,
      action: 'personal.baja',
      entityType: 'staff',
      entityId: id,
      detail: `${current.displayName} desactivada; ${current.openAssignments} incidentes abiertos asignados`,
      ip: clientIp(req),
    });
    res.json({ staff: await loadStaff(id) });
  });

  router.post('/staff/:id/activate', async (req, res) => {
    const { actor } = getAuth(res);
    const id = staffId(req.params.id);
    await loadStaff(id);
    await execute(db, 'UPDATE staff SET is_active = 1 WHERE id = ?', [id]);
    await audit(db, { actorStaffId: actor.id, action: 'personal.reactivacion', entityType: 'staff', entityId: id, ip: clientIp(req) });
    res.json({ staff: await loadStaff(id) });
  });

  router.post('/staff/:id/password', async (req, res) => {
    const { actor } = getAuth(res);
    const id = staffId(req.params.id);
    const input = parse(z.object({ password }), req.body);
    await loadStaff(id);
    await execute(db, 'UPDATE staff SET password_hash = ? WHERE id = ?', [await hashPassword(input.password), id]);
    if (id !== actor.id) await revokeAllSessions(db, id);
    await audit(db, { actorStaffId: actor.id, action: 'personal.contrasena', entityType: 'staff', entityId: id, ip: clientIp(req) });
    res.status(204).end();
  });

  router.get('/teams', async (_req, res) => {
    const rows = await selectRows<TeamRow>(
      db,
      `SELECT t.id, t.name, t.note, t.availability, t.is_active,
              (SELECT COUNT(*) FROM staff s WHERE s.team_id = t.id AND s.is_active = 1) AS members,
              (SELECT COUNT(*) FROM incidents i WHERE i.assigned_team_id = t.id AND i.status <> 'cerrado') AS open_incidents
         FROM teams t ORDER BY t.is_active DESC, t.name`,
    );
    res.json({
      items: rows.map((row) => ({
        id: row.id,
        name: row.name,
        note: row.note,
        availability: row.availability,
        isActive: Boolean(row.is_active),
        members: Number(row.members),
        openIncidents: Number(row.open_incidents),
      })),
    });
  });

  router.post('/teams', async (req, res) => {
    const { actor } = getAuth(res);
    const input = parse(createTeamSchema, req.body);
    const id = await uniqueSlug(db, 'teams', 'id', slugify(input.name).slice(0, 36));
    try {
      await execute(db, 'INSERT INTO teams (id, name, note, availability) VALUES (?, ?, ?, ?)', [
        id,
        input.name,
        input.note ?? '',
        input.availability,
      ]);
    } catch (error) {
      if (isDuplicateKey(error, 'uq_teams_name')) throw conflict('TEAM_EXISTS', 'Ya existe un equipo con ese nombre.');
      throw error;
    }
    await audit(db, { actorStaffId: actor.id, action: 'equipo.alta', entityType: 'team', entityId: id, detail: input.name, ip: clientIp(req) });
    res.status(201).json({ team: { id } });
  });

  router.patch('/teams/:id', async (req, res) => {
    const { actor } = getAuth(res);
    const id = parse(z.string().max(40), req.params.id);
    const input = parse(updateTeamSchema, req.body);
    const current = await selectOne<TeamRow>(db, 'SELECT id, name, note, availability, is_active FROM teams WHERE id = ?', [id]);
    if (!current) throw notFound('No encontramos ese equipo.');
    try {
      await execute(db, 'UPDATE teams SET name = ?, note = ?, availability = ?, is_active = ? WHERE id = ?', [
        input.name ?? current.name,
        input.note === undefined ? current.note : input.note ?? '',
        input.availability ?? current.availability,
        input.isActive === undefined ? current.is_active : input.isActive ? 1 : 0,
        id,
      ]);
    } catch (error) {
      if (isDuplicateKey(error, 'uq_teams_name')) throw conflict('TEAM_EXISTS', 'Ya existe un equipo con ese nombre.');
      throw error;
    }
    await audit(db, {
      actorStaffId: actor.id,
      action: 'equipo.edicion',
      entityType: 'team',
      entityId: id,
      detail: Object.entries(input)
        .map(([key, value]) => `${key}: ${String(value)}`)
        .join(', '),
      ip: clientIp(req),
    });
    res.json({ team: { id } });
  });

  return router;
}
