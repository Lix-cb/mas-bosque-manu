// Applies the migrations in db/migrations that have not been applied yet.
import { config } from '../src/config.ts';
import { runMigrations } from '../src/db/migrate.ts';
import { describeDatabaseError } from '../src/lib/db-errors.ts';

try {
  const applied = await runMigrations(config.db);
  console.log(applied.length > 0 ? `Migraciones aplicadas: ${applied.join(', ')}` : 'El esquema ya estaba al día.');
} catch (error) {
  console.error(`No se pudieron aplicar las migraciones: ${describeDatabaseError(error)}`);
  process.exitCode = 1;
}
