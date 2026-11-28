import { createApp } from './app.ts';
import { config } from './config.ts';
import { createPool } from './db/pool.ts';
import { lanAddresses } from './lib/network.ts';
import { checkHealth } from './routes/health.ts';

const pool = createPool(config.db);
const app = createApp(pool);

const server = app.listen(config.port, config.host, async () => {
  console.log(`\nAPI de Más Bosque Manu en http://localhost:${config.port}/api/v1/health`);
  for (const { name, address } of lanAddresses()) {
    console.log(`  Red local (${name}): http://${address}:${config.port}`);
  }
  const health = await checkHealth(pool);
  if (health.ready) {
    console.log(
      `Base de datos: OK · ${config.db.host}:${config.db.port}/${config.db.database} · esquema ${health.schemaVersion ?? '?'}\n`,
    );
  } else {
    console.warn(`Base de datos: SIN CONEXIÓN · ${health.error}\n`);
  }
});

server.on('error', (error: NodeJS.ErrnoException) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`El puerto ${config.port} ya está en uso. Cierra el otro proceso o cambia API_PORT en .env.`);
  } else {
    console.error('No se pudo iniciar la API:', error.message);
  }
  process.exit(1);
});

let closing = false;
async function shutdown(signal: string) {
  if (closing) return;
  closing = true;
  console.log(`\n${signal} recibido, cerrando la API...`);
  server.close();
  await pool.end().catch(() => undefined);
  process.exit(0);
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
