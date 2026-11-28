// Deletes the database and builds it again from scratch. Destroys every incident,
// account and edit, so it asks for --yes.
import { config } from '../src/config.ts';
import { dropDatabase, ensureDatabase, runMigrations } from '../src/db/migrate.ts';
import { runSeed } from '../src/db/run-seed.ts';
import { describeDatabaseError } from '../src/lib/db-errors.ts';

if (!process.argv.includes('--yes')) {
  console.error(`Esto borra TODA la base de datos ${config.db.database} (incidentes, cuentas y contenidos).`);
  console.error('Si estás seguro, ejecuta: npm run db:reset -- --yes');
  process.exit(1);
}

try {
  await dropDatabase(config.db);
  await ensureDatabase(config.db);
  await runMigrations(config.db);
  const seed = await runSeed(config.db, { admin: config.seedAdminPassword, rescuer: config.seedRescuerPassword });
  console.log(`Base de datos ${config.db.database} reconstruida (${seed.inserted} filas de prueba).`);
} catch (error) {
  console.error(`No se pudo reiniciar la base de datos: ${describeDatabaseError(error)}`);
  process.exitCode = 1;
}
