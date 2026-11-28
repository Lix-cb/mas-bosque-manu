import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';

import { execute, selectOne, type Pool, type RowDataPacket } from '../db/pool.ts';
import type { Actor, StaffRole } from '../domain/incidents.ts';
import { forbidden, tooManyRequests, unauthorized } from '../lib/errors.ts';
import { burnPasswordCheck, verifyPassword } from '../lib/passwords.ts';
import { RateLimiter } from '../lib/rate-limit.ts';
import { newToken, sha256Hex } from '../lib/tokens.ts';
import { audit } from './audit.ts';
import { loadSettings } from './settings.ts';

export type StaffAvailability = 'en_turno' | 'ocupado' | 'fuera_de_turno';

export type StaffProfileDto = {
  id: number;
  email: string;
  displayName: string;
  role: StaffRole;
  teamId: string | null;
  teamName: string | null;
  availability: StaffAvailability;
};

export type AuthContext = {
  sessionId: number;
  actor: Actor;
  profile: StaffProfileDto;
};

type StaffRow = RowDataPacket & {
  id: number;
  email: string;
  display_name: string;
  role: StaffRole;
  team_id: string | null;
  team_name: string | null;
  availability: StaffAvailability;
  is_active: number;
  password_hash: string;
};

function toProfile(row: StaffRow): StaffProfileDto {
  return {
    id: row.id,
    email: row.email,
    displayName: row.display_name,
    role: row.role,
    teamId: row.team_id,
    teamName: row.team_name,
    availability: row.availability,
  };
}

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(3)
    .max(190)
    .regex(/^[^\s@]+@[^\s@]+$/, 'Escribe un correo válido.'),
  password: z.string().min(1).max(200),
  app: z.enum(['rescatista', 'admin']),
});

// Ten failed attempts per e-mail and address every 10 minutes.
const failedLogins = new RateLimiter(10, 10 * 60 * 1000);

export async function login(db: Pool, input: z.infer<typeof loginSchema>, ip: string | null) {
  const limiterKey = `${ip ?? 'desconocida'}|${input.email}`;
  if (failedLogins.isBlocked(limiterKey)) {
    throw tooManyRequests('Demasiados intentos fallidos. Espera unos minutos e inténtalo de nuevo.');
  }

  const row = await selectOne<StaffRow>(
    db,
    `SELECT s.id, s.email, s.display_name, s.role, s.team_id, t.name AS team_name, s.availability,
            s.is_active, s.password_hash
       FROM staff s LEFT JOIN teams t ON t.id = s.team_id
      WHERE s.email = ?`,
    [input.email],
  );

  const valid = row ? await verifyPassword(input.password, row.password_hash) : (await burnPasswordCheck(input.password), false);
  if (!row || !valid) {
    failedLogins.take(limiterKey);
    await audit(db, {
      actorStaffId: row?.id ?? null,
      action: 'sesion.fallida',
      entityType: 'staff',
      detail: `Intento con ${input.email}`,
      ip,
    });
    throw unauthorized('INVALID_CREDENTIALS', 'Correo o contraseña incorrectos.');
  }
  if (!row.is_active) {
    throw forbidden('Esta cuenta está desactivada. Contacta a la coordinación.', 'ACCOUNT_DISABLED');
  }
  const requiredRole: StaffRole = input.app === 'admin' ? 'administrador' : 'rescatista';
  if (row.role !== requiredRole) {
    throw forbidden(
      input.app === 'admin'
        ? 'Esta cuenta no tiene acceso al panel de administración.'
        : 'Esta cuenta no tiene acceso a la app de rescatistas.',
      'WRONG_APP',
    );
  }

  failedLogins.reset(limiterKey);
  const settings = await loadSettings(db);
  const token = newToken();
  const expiresAt = new Date(Date.now() + settings.sessionHours * 60 * 60 * 1000);
  await execute(
    db,
    `INSERT INTO staff_sessions (staff_id, token_hash, client_app, expires_at, last_seen_at)
     VALUES (?, ?, ?, ?, UTC_TIMESTAMP(3))`,
    [row.id, sha256Hex(token), input.app, expiresAt],
  );
  await execute(db, 'UPDATE staff SET last_login_at = UTC_TIMESTAMP(3) WHERE id = ?', [row.id]);
  await audit(db, {
    actorStaffId: row.id,
    action: 'sesion.inicio',
    entityType: 'staff',
    entityId: row.id,
    detail: input.app === 'admin' ? 'Panel de administración' : 'App de rescatistas',
    ip,
  });

  return { token, expiresAt: expiresAt.toISOString(), staff: toProfile(row) };
}

export async function logout(db: Pool, auth: AuthContext): Promise<void> {
  await execute(db, 'UPDATE staff_sessions SET revoked_at = UTC_TIMESTAMP(3) WHERE id = ? AND revoked_at IS NULL', [
    auth.sessionId,
  ]);
}

export async function revokeAllSessions(db: Pool, staffId: number): Promise<void> {
  await execute(db, 'UPDATE staff_sessions SET revoked_at = UTC_TIMESTAMP(3) WHERE staff_id = ? AND revoked_at IS NULL', [
    staffId,
  ]);
}

type SessionRow = StaffRow & {
  session_id: number;
  expires_at: Date;
  revoked_at: Date | null;
  last_seen_at: Date | null;
};

/** Express middleware: requires a valid bearer token from one of the given roles. */
export function requireStaff(db: Pool, roles: StaffRole[]) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const match = /^Bearer\s+([A-Za-z0-9_-]{20,200})$/.exec(req.get('authorization') ?? '');
    if (!match) throw unauthorized();

    const row = await selectOne<SessionRow>(
      db,
      `SELECT ss.id AS session_id, ss.expires_at, ss.revoked_at, ss.last_seen_at,
              s.id, s.email, s.display_name, s.role, s.team_id, t.name AS team_name, s.availability,
              s.is_active, s.password_hash
         FROM staff_sessions ss
         JOIN staff s ON s.id = ss.staff_id
         LEFT JOIN teams t ON t.id = s.team_id
        WHERE ss.token_hash = ?`,
      [sha256Hex(match[1])],
    );
    if (!row || row.revoked_at || row.expires_at.getTime() <= Date.now()) {
      throw unauthorized('SESSION_EXPIRED', 'Tu sesión terminó. Vuelve a iniciar sesión.');
    }
    // Checked on every request, so deactivating an account cuts access immediately.
    if (!row.is_active) {
      throw unauthorized('ACCOUNT_DISABLED', 'Tu cuenta fue desactivada. Contacta a la coordinación.');
    }
    if (!roles.includes(row.role)) throw forbidden();

    const auth: AuthContext = {
      sessionId: row.session_id,
      actor: { id: row.id, role: row.role, teamId: row.team_id, displayName: row.display_name },
      profile: toProfile(row),
    };
    res.locals.auth = auth;

    if (!row.last_seen_at || Date.now() - row.last_seen_at.getTime() > 60_000) {
      execute(db, 'UPDATE staff_sessions SET last_seen_at = UTC_TIMESTAMP(3) WHERE id = ?', [row.session_id]).catch(
        () => undefined,
      );
    }
    next();
  };
}

export function getAuth(res: Response): AuthContext {
  const auth = res.locals.auth as AuthContext | undefined;
  if (!auth) throw unauthorized();
  return auth;
}

export function clientIp(req: Request): string | null {
  return req.ip ?? req.socket.remoteAddress ?? null;
}
