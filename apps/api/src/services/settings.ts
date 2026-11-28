import { z } from 'zod';

import { execute, selectRows, type Queryable, type RowDataPacket } from '../db/pool.ts';
import type { IncidentPriority, RescuerVisibility } from '../domain/incidents.ts';

/** Settings shown in A08. Every one of them changes how the API behaves. */
export type AppSettings = {
  /** Lifetime of new staff sessions, in hours. */
  sessionHours: number;
  /** Assigned incidents a rescuer can see besides unassigned ones and their own. */
  rescuerVisibility: RescuerVisibility;
  /** Priority given to new SOS requests from visitors. */
  sosDefaultPriority: IncidentPriority;
};

export const DEFAULT_SETTINGS: AppSettings = {
  sessionHours: 12,
  rescuerVisibility: 'equipo',
  sosDefaultPriority: 'alta',
};

export const settingsSchema = z.object({
  sessionHours: z.number().int().min(1).max(72),
  rescuerVisibility: z.enum(['propios', 'equipo', 'todos']),
  sosDefaultPriority: z.enum(['alta', 'media', 'baja']),
});

const KEYS: Record<keyof AppSettings, string> = {
  sessionHours: 'session_hours',
  rescuerVisibility: 'rescuer_visibility',
  sosDefaultPriority: 'sos_default_priority',
};

type SettingRow = RowDataPacket & { setting_key: string; setting_value: string };

export async function loadSettings(db: Queryable): Promise<AppSettings> {
  const rows = await selectRows<SettingRow>(db, 'SELECT setting_key, setting_value FROM app_settings');
  const stored = new Map(rows.map((row) => [row.setting_key, row.setting_value]));
  const candidate = {
    sessionHours: Number(stored.get(KEYS.sessionHours) ?? DEFAULT_SETTINGS.sessionHours),
    rescuerVisibility: stored.get(KEYS.rescuerVisibility) ?? DEFAULT_SETTINGS.rescuerVisibility,
    sosDefaultPriority: stored.get(KEYS.sosDefaultPriority) ?? DEFAULT_SETTINGS.sosDefaultPriority,
  };
  // A value edited by hand in phpMyAdmin that is out of range falls back to the default.
  const parsed = settingsSchema.safeParse(candidate);
  return parsed.success ? parsed.data : DEFAULT_SETTINGS;
}

export async function saveSettings(db: Queryable, settings: AppSettings, staffId: number): Promise<void> {
  for (const key of Object.keys(KEYS) as (keyof AppSettings)[]) {
    await execute(
      db,
      `INSERT INTO app_settings (setting_key, setting_value, updated_by) VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_by = VALUES(updated_by)`,
      [KEYS[key], String(settings[key]), staffId],
    );
  }
}
