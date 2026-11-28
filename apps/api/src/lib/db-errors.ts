const CONNECTION_CODES = new Set([
  'ECONNREFUSED',
  'ETIMEDOUT',
  'ENOTFOUND',
  'EHOSTUNREACH',
  'PROTOCOL_CONNECTION_LOST',
  'ER_ACCESS_DENIED_ERROR',
  'ER_BAD_DB_ERROR',
  'ER_NO_SUCH_TABLE',
  'ER_CON_COUNT_ERROR',
]);

function codeOf(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null) return undefined;
  const err = error as { code?: unknown; errors?: unknown[] };
  if (typeof err.code === 'string') return err.code;
  // Node reports "connection refused" on both IPv4 and IPv6 as an AggregateError.
  if (Array.isArray(err.errors)) return codeOf(err.errors[0]);
  return undefined;
}

/** True when the API is running but cannot use the database. */
export function isDatabaseUnavailable(error: unknown): boolean {
  const code = codeOf(error);
  return code !== undefined && CONNECTION_CODES.has(code);
}

/** Short Spanish hint shown by /health and in the logs. */
export function describeDatabaseError(error: unknown): string {
  switch (codeOf(error)) {
    case 'ECONNREFUSED':
      return 'MySQL/MariaDB no responde. Inicia MySQL en XAMPP y revisa DB_HOST y DB_PORT en .env.';
    case 'ETIMEDOUT':
    case 'EHOSTUNREACH':
    case 'ENOTFOUND':
      return 'No se pudo alcanzar el servidor de base de datos. Revisa DB_HOST en .env.';
    case 'ER_ACCESS_DENIED_ERROR':
      return 'Usuario o contraseña de la base de datos incorrectos. Revisa DB_USER y DB_PASSWORD en .env.';
    case 'ER_BAD_DB_ERROR':
      return 'La base de datos no existe. Ejecuta npm run db:setup.';
    case 'ER_NO_SUCH_TABLE':
      return 'Faltan tablas en la base de datos. Ejecuta npm run db:migrate.';
    case 'ER_CON_COUNT_ERROR':
      return 'MySQL/MariaDB rechazó la conexión por exceso de conexiones.';
    case 'PROTOCOL_CONNECTION_LOST':
      return 'Se perdió la conexión con MySQL/MariaDB.';
    default:
      return error instanceof Error ? error.message : 'Error desconocido de base de datos.';
  }
}
