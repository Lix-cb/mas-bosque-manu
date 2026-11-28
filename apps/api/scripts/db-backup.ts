// Saves a full copy of the database (incidents, history, accounts, catalog) as a SQL
// file in apps/api/backups/. It only reads: nothing in the database changes.
//
//   npm run db:backup
//
// The file holds visitors' locations and password hashes: keep it on this computer
// (backups/ is ignored by git) or on an encrypted drive.
import { stat } from 'node:fs/promises';

import { config } from '../src/config.ts';
import { dumpDatabase } from './mysql-tools.ts';

try {
  const file = await dumpDatabase(config.db);
  const { size } = await stat(file);
  console.log(`Respaldo de ${config.db.database} guardado en:\n  ${file}\n  (${(size / 1024).toFixed(0)} KB)`);
  console.log('Para restaurarlo: npm run db:restore -- "<archivo>" --yes');
} catch (error) {
  console.error(`No se pudo respaldar ${config.db.database}: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
