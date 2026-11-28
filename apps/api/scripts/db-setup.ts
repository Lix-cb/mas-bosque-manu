// Creates the database (if needed), applies pending migrations and loads the seed.
// Safe to run again at any time: nothing that already exists is modified.
import { config } from '../src/config.ts';
import { ensureDatabase, runMigrations } from '../src/db/migrate.ts';
import { runSeed } from '../src/db/run-seed.ts';
import { describeDatabaseError } from '../src/lib/db-errors.ts';

const { host, port, database } = config.db;
console.log(`Base de datos: ${host}:${port}/${database}`);

try {
  const created = await ensureDatabase(config.db);
  console.log(created ? `Se creó la base de datos ${database}.` : `La base de datos ${database} ya existía.`);

  const applied = await runMigrations(config.db);
  console.log(applied.length > 0 ? `Migraciones aplicadas: ${applied.join(', ')}` : 'El esquema ya estaba al día.');

  const seed = await runSeed(config.db, { admin: config.seedAdminPassword, rescuer: config.seedRescuerPassword });
  console.log(`Semilla: ${seed.inserted} filas nuevas de ${seed.statements} (las existentes no se modifican).`);
  console.log('\nListo. Cuentas de prueba:');
  console.log('  admin@bosque.test          (panel de administración)');
  console.log('  rescate.alfa@bosque.test   (app de rescatistas, Equipo Alfa)');
  console.log('  rescate.bravo@bosque.test  (app de rescatistas, Equipo Bravo)');
  console.log('Las contraseñas están en SEED_ADMIN_PASSWORD y SEED_RESCUER_PASSWORD (.env).');
} catch (error) {
  console.error(`\nNo se pudo preparar la base de datos: ${describeDatabaseError(error)}`);
  process.exitCode = 1;
}
