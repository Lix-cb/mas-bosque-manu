import { execute, type Queryable } from '../db/pool.ts';

export type AuditEntry = {
  actorStaffId: number | null;
  action: string;
  entityType?: string;
  entityId?: string | number;
  detail?: string;
  ip?: string | null;
};

/** Appends an entry to audit_log. Audit failures are logged but never block the action. */
export async function audit(db: Queryable, entry: AuditEntry): Promise<void> {
  try {
    await execute(
      db,
      `INSERT INTO audit_log (actor_staff_id, action, entity_type, entity_id, detail, ip)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        entry.actorStaffId,
        entry.action,
        entry.entityType ?? null,
        entry.entityId === undefined ? null : String(entry.entityId),
        entry.detail ? entry.detail.slice(0, 500) : null,
        entry.ip ?? null,
      ],
    );
  } catch (error) {
    console.error('[audit] could not record', entry.action, error instanceof Error ? error.message : error);
  }
}
