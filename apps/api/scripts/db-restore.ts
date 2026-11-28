// Loads a backup made with `npm run db:backup`.
//
//   npm run db:restore -- "backups\mas_bosque_manu_2026-12-02_210000.sql" --yes
//   npm run db:restore -- "<archivo>" --into mas_bosque_manu_revision --yes
//
// The tables in the file replace the ones in the target database, so it asks for
// --yes. Before that, the current contents of the target are backed up
// automatically. Only databases whose name starts with mas_bosque_manu are accepted.
import { existsSync } from 'node:fs';
import path from 'node:path';

import { config } from '../src/config.ts';
import { ensureDatabase, openAdminConnection } from '../src/db/migrate.ts';
import { describeDatabaseError } from '../src/lib/db-errors.ts';
import type { RowDataPacket } from 'mysql2/promise';

import { dumpDatabase, isProjectDatabase, loadDump } from './mysql-tools.ts';

const args = process.argv.slice(2);
const intoIndex = args.indexOf('--into');
const target = intoIndex >= 0 ? args[intoIndex + 1] : config.db.database;
const positional = args.filter((arg, index) => !arg.startsWith('--') && (intoIndex < 0 || index !== intoIndex + 1));
const fileArg = positional[0];

if (!fileArg) {
  console.error('Indica el archivo: npm run db:restore -- "backups\\<archivo>.sql" --yes');
  process.exit(1);
}
const file = path.resolve(fileArg);
if (!existsSync(file)) {
  console.error(`No existe el archivo ${file}`);
  process.exit(1);
}
if (!target || !isProjectDatabase(target)) {
  console.error(`Solo se restaura en bases cuyo nombre empieza con mas_bosque_manu (recibí "${target ?? ''}").`);
  process.exit(1);
}
if (!args.includes('--yes')) {
  console.error(`Esto reemplaza las tablas de ${target} con el contenido de:\n  ${file}`);
  console.error('Antes se guarda un respaldo automático de lo que haya. Si estás seguro, agrega --yes.');
  process.exit(1);
}

const db = { ...config.db, database: target };

try {
  await ensureDatabase(db);
  const conn = await openAdminConnection(db, false);
  let tables = 0;
  try {
    const [rows] = await conn.query<RowDataPacket[]>(
      'SELECT COUNT(*) AS total FROM information_schema.TABLES WHERE TABLE_SCHEMA = ?',
      [target],
    );
    tables = Number(rows[0]?.total ?? 0);
  } finally {
    await conn.end();
  }
  if (tables > 0) {
    const safety = await dumpDatabase(db, 'antes-de-restaurar');
    console.log(`Respaldo previo de ${target}: ${safety}`);
  }
  await loadDump(db, file);
  console.log(`Restaurado en ${target}. Comprueba con: npm run preflight (con la API encendida).`);
} catch (error) {
  const detail = error instanceof Error && 'code' in error ? describeDatabaseError(error) : error instanceof Error ? error.message : String(error);
  console.error(`No se pudo restaurar: ${detail}`);
  process.exitCode = 1;
}
