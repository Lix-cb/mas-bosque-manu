// Loads the test data. Rows that already exist are left untouched.
import { config } from '../src/config.ts';
import { runSeed } from '../src/db/run-seed.ts';
import { describeDatabaseError } from '../src/lib/db-errors.ts';

try {
  const seed = await runSeed(config.db, { admin: config.seedAdminPassword, rescuer: config.seedRescuerPassword });
  console.log(`Semilla: ${seed.inserted} filas nuevas de ${seed.statements} (las existentes no se modifican).`);
} catch (error) {
  console.error(`No se pudo cargar la semilla: ${describeDatabaseError(error)}`);
  process.exitCode = 1;
}
