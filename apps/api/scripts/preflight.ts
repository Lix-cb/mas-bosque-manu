// Diagnosis of the local server: this laptop, MariaDB, the API, the admin panel, the maps
// and the network the phones use. It only reads data and signs in with the test accounts:
// it never installs, migrates, resets or starts anything, and it never prints passwords.
//
//   npm run preflight                               everything (the API should be running)
//   npm run preflight -- --skip-api                 before starting the API
//   npm run preflight -- --skip-api --skip-network  only this laptop, the database and the maps
//   npm run preflight -- http://192.168.1.20:4000   check the API through the LAN address
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { connect } from 'node:net';
import path from 'node:path';

import mysql, { type Connection, type RowDataPacket } from 'mysql2/promise';

import { API_ROOT, config } from '../src/config.ts';
import { migrationVersions } from '../src/db/migrate.ts';
import { describeDatabaseError } from '../src/lib/db-errors.ts';
import { lanAddresses } from '../src/lib/network.ts';
import {
  CATEGORY_LABEL,
  evaluateInbound,
  readFirewallRules,
  readNetworkProfiles,
  type NetworkCategory,
} from './diagnostics/windows-network.ts';

const REPO_ROOT = path.resolve(API_ROOT, '..', '..');
const args = process.argv.slice(2);
const skipApi = args.includes('--skip-api');
const skipNetwork = args.includes('--skip-network');
const base = (args.find((arg) => /^https?:\/\//i.test(arg)) ?? `http://localhost:${config.port}`).replace(/\/+$/, '');
const PANEL_PORTS = [
  { port: 5173, how: 'npm run dev' },
  { port: 4173, how: 'npm run preview' },
];

type Level = 'OK' | 'FALLA' | 'AVISO' | 'INFO';
const totals = { FALLA: 0, AVISO: 0 };

function report(level: Level, label: string, detail = '', fix = ''): void {
  if (level === 'FALLA' || level === 'AVISO') totals[level] += 1;
  console.log(`  ${level.padEnd(5)} ${label}${detail ? ` · ${detail}` : ''}`);
  if (fix && level !== 'OK') console.log(`        → ${fix}`);
}

function section(title: string): void {
  console.log(`\n${title}`);
}

function tcpOpen(host: string, port: number, timeoutMs: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = connect({ host, port });
    const finish = (open: boolean) => {
      socket.destroy();
      resolve(open);
    };
    socket.setTimeout(timeoutMs, () => finish(false));
    socket.once('connect', () => finish(true));
    socket.once('error', () => finish(false));
  });
}

function readJson(file: string): unknown {
  return JSON.parse(readFileSync(file, 'utf8'));
}

// This laptop

function checkNode(): void {
  const engines = (readJson(path.join(API_ROOT, 'package.json')) as { engines?: { node?: string } }).engines;
  const required = engines?.node ?? '>=22.18.0';
  const [minMajor = 0, minMinor = 0] = required.replace(/[^\d.]/g, '').split('.').map(Number);
  const [major = 0, minor = 0] = process.versions.node.split('.').map(Number);
  const ok = major > minMajor || (major === minMajor && minor >= minMinor);
  report(
    ok ? 'OK' : 'FALLA',
    `Node.js ${process.versions.node}`,
    `se requiere ${required}`,
    'Instala Node.js 24 LTS (nodejs.org) y abre una terminal nueva.',
  );
}

type LockFile = { packages?: Record<string, { version?: string; optional?: boolean; devOptional?: boolean }> };

/** Packages in package-lock.json that node_modules lacks or has in another version. */
function lockDrift(appRoot: string): number | null {
  const lockPath = path.join(appRoot, 'package-lock.json');
  const installedPath = path.join(appRoot, 'node_modules', '.package-lock.json');
  if (!existsSync(lockPath) || !existsSync(installedPath)) return null;
  const wanted = (readJson(lockPath) as LockFile).packages ?? {};
  const installed = (readJson(installedPath) as LockFile).packages ?? {};
  let drift = 0;
  for (const [key, entry] of Object.entries(wanted)) {
    if (key === '' || !key.startsWith('node_modules/')) continue;
    const present = installed[key];
    if (!present) {
      // Platform-specific optional packages (other operating systems) are never installed.
      if (!entry.optional && !entry.devOptional) drift += 1;
    } else if (entry.version && present.version !== entry.version) {
      drift += 1;
    }
  }
  return drift;
}

function checkDependencies(): void {
  const apps = [
    { dir: 'api', label: 'de la API', marker: 'express', needed: true },
    { dir: 'admin', label: 'del panel', marker: 'vite', needed: true },
    { dir: 'visitor', label: 'de la app del visitante', marker: 'expo', needed: false },
    { dir: 'rescuer', label: 'de la app del rescatista', marker: 'expo', needed: false },
  ];
  for (const app of apps) {
    const root = path.join(REPO_ROOT, 'apps', app.dir);
    const fix = `cd apps\\${app.dir}; npm install   (requiere internet)`;
    if (!existsSync(path.join(root, 'node_modules', app.marker, 'package.json'))) {
      report(
        app.needed ? 'FALLA' : 'AVISO',
        `Dependencias ${app.label}`,
        app.needed ? 'no instaladas' : 'no instaladas (solo hacen falta para Expo Go o para compilar el APK)',
        fix,
      );
      continue;
    }
    const drift = lockDrift(root);
    if (drift) {
      report('AVISO', `Dependencias ${app.label}`, `${drift} paquetes no coinciden con package-lock.json`, fix);
    } else {
      report('OK', `Dependencias ${app.label}`, 'instaladas');
    }
  }
}

function envKeys(file: string): Set<string> {
  if (!existsSync(file)) return new Set();
  return new Set([...readFileSync(file, 'utf8').matchAll(/^\s*([A-Z][A-Z0-9_]*)\s*=/gm)].map((match) => match[1]));
}

function checkEnvironment(): void {
  const envFile = path.join(API_ROOT, '.env');
  if (existsSync(envFile)) {
    report('OK', 'apps\\api\\.env', 'existe');
    const defined = envKeys(envFile);
    const missing = [...envKeys(path.join(API_ROOT, '.env.example'))].filter((key) => !defined.has(key));
    if (missing.length > 0) report('INFO', 'Variables que .env no define (se usa su valor por defecto)', missing.join(', '));
  } else {
    report(
      'AVISO',
      'apps\\api\\.env',
      'no existe: se usan los valores por defecto',
      'En apps\\api: Copy-Item .env.example .env   y ajusta DB_PORT',
    );
  }

  const { db } = config;
  report(
    'INFO',
    'Configuración',
    `API ${config.host}:${config.port} · BD ${db.user}@${db.host}:${db.port}/${db.database} · contraseña ${db.password ? 'definida' : 'vacía'} · CORS ${config.corsOrigins.join(', ')}`,
  );
  if (['127.0.0.1', 'localhost', '::1'].includes(config.host)) {
    report('FALLA', 'API_HOST', `${config.host} solo acepta conexiones de esta laptop`, 'Pon API_HOST=0.0.0.0 en apps\\api\\.env.');
  }
  if (config.corsOrigins.includes('*')) {
    report(
      'AVISO',
      'CORS_ORIGINS=*',
      'cualquier página web abierta en un navegador de la red puede llamar a la API',
      'Usa CORS_ORIGINS=private en apps\\api\\.env.',
    );
  }
}

type MysqlIni = { file: string; port: number | null; bindAddress: string | null };

function readXamppIni(): MysqlIni | null {
  const dirs = [process.env.MYSQL_BIN_DIR, 'C:\\xampp\\mysql\\bin'].filter((dir): dir is string => Boolean(dir?.trim()));
  for (const dir of dirs) {
    const file = path.join(dir, 'my.ini');
    if (!existsSync(file)) continue;
    let inServer = false;
    let port: number | null = null;
    let bindAddress: string | null = null;
    for (const raw of readFileSync(file, 'latin1').split(/\r?\n/)) {
      const line = raw.trim();
      if (line === '' || line.startsWith('#') || line.startsWith(';')) continue;
      const header = /^\[(.+)\]$/.exec(line);
      if (header) {
        inServer = header[1].trim().toLowerCase() === 'mysqld';
        continue;
      }
      if (!inServer) continue;
      const entry = /^([\w-]+)\s*=\s*(.*)$/.exec(line);
      if (entry?.[1] === 'port') port = Number.parseInt(entry[2], 10);
      if (entry?.[1] === 'bind-address') bindAddress = entry[2].trim();
    }
    return { file, port, bindAddress };
  }
  return null;
}

function checkXampp(): void {
  const ini = readXamppIni();
  const localDb = ['127.0.0.1', 'localhost', '::1'].includes(config.db.host);
  if (!ini) {
    if (localDb) report('INFO', 'XAMPP', 'no se encontró C:\\xampp\\mysql\\bin\\my.ini (MYSQL_BIN_DIR permite indicar otra carpeta)');
    return;
  }
  if (localDb && ini.port !== null) {
    if (ini.port === config.db.port) {
      report('OK', 'Puerto de MariaDB', `XAMPP y DB_PORT usan ${ini.port}`);
    } else {
      report(
        'FALLA',
        'Puerto de MariaDB',
        `DB_PORT=${config.db.port}, pero XAMPP usa ${ini.port} (${ini.file})`,
        `Pon DB_PORT=${ini.port} en apps\\api\\.env.`,
      );
    }
  }
  const listensOnNetwork = ini.bindAddress === null || ['0.0.0.0', '::', '*'].includes(ini.bindAddress);
  if (listensOnNetwork && !config.db.password) {
    report(
      'AVISO',
      'MariaDB acepta conexiones desde la red y la contraseña está vacía',
      'la API está en esta misma laptop y no lo necesita',
      `En ${ini.file}, sección [mysqld], agrega bind-address=127.0.0.1 y reinicia MySQL en XAMPP.`,
    );
  }
}

// Database

async function checkDatabase(): Promise<void> {
  const { db } = config;
  if (!(await tcpOpen(db.host, db.port, 2500))) {
    report(
      'FALLA',
      `MariaDB en ${db.host}:${db.port}`,
      'no responde',
      'Abre el Panel de control de XAMPP y pulsa Start en MySQL. Si ya está en verde, revisa DB_PORT.',
    );
    return;
  }
  let conn: Connection;
  try {
    conn = await mysql.createConnection({
      host: db.host,
      port: db.port,
      user: db.user,
      password: db.password,
      connectTimeout: 5000,
    });
  } catch (error) {
    report('FALLA', 'Conexión con MariaDB', describeDatabaseError(error));
    return;
  }
  try {
    const [[server]] = await conn.query<RowDataPacket[]>('SELECT VERSION() AS version');
    report('OK', `MariaDB ${String(server?.version)}`, `${db.host}:${db.port}`);

    const [schemas] = await conn.query<RowDataPacket[]>(
      'SELECT SCHEMA_NAME FROM information_schema.SCHEMATA WHERE SCHEMA_NAME = ?',
      [db.database],
    );
    if (schemas.length === 0) {
      report('FALLA', `Base de datos ${db.database}`, 'no existe', 'En apps\\api: npm run db:setup   (no borra nada)');
      return;
    }
    await conn.query('USE ??', [db.database]);

    const expected = await migrationVersions();
    let applied: string[] = [];
    try {
      const [rows] = await conn.query<RowDataPacket[]>('SELECT version FROM schema_migrations');
      applied = rows.map((row) => String(row.version));
    } catch {
      // No schema_migrations table: nothing has been applied yet.
    }
    const pending = expected.filter((version) => !applied.includes(version));
    report(
      pending.length === 0 ? 'OK' : 'FALLA',
      'Migraciones',
      pending.length === 0 ? `al día (${expected.at(-1)})` : `faltan ${pending.join(', ')}`,
      'En apps\\api: npm run db:migrate   (o importa en phpMyAdmin los .sql que faltan de db\\migrations, en orden)',
    );
    if (pending.length > 0) return;

    const [[data]] = await conn.query<RowDataPacket[]>(
      `SELECT
         (SELECT COUNT(*) FROM incidents) AS incidents,
         (SELECT COUNT(*) FROM incidents WHERE status <> 'cerrado') AS open_incidents,
         (SELECT COUNT(*) FROM staff WHERE is_active = 1 AND role = 'rescatista') AS rescuers,
         (SELECT COUNT(*) FROM staff WHERE is_active = 1 AND role = 'administrador') AS admins,
         (SELECT MAX(folio) FROM incidents) AS last_folio`,
    );
    report(
      data && Number(data.rescuers) > 0 && Number(data.admins) > 0 ? 'OK' : 'FALLA',
      'Datos',
      `${data?.incidents} incidentes (${data?.open_incidents} abiertos, último ${data?.last_folio ?? 'ninguno'}) · ${data?.rescuers} rescatistas y ${data?.admins} administradores activos`,
      'En apps\\api: npm run db:seed   (crea las cuentas de prueba que falten)',
    );
  } catch (error) {
    report('FALLA', 'Consulta a la base de datos', describeDatabaseError(error));
  } finally {
    await conn.end().catch(() => undefined);
  }
}

// Maps

function checkMapFiles(): void {
  const geoFile = path.join(API_ROOT, 'db', 'geo', 'la-primavera.geojson');
  if (existsSync(geoFile)) {
    const features = (readJson(geoFile) as { features?: unknown[] }).features?.length ?? 0;
    report(features > 0 ? 'OK' : 'AVISO', 'Caminos de OpenStreetMap (db\\geo\\la-primavera.geojson)', `${features} elementos`);
  } else {
    report(
      'AVISO',
      'Caminos de OpenStreetMap',
      'falta db\\geo\\la-primavera.geojson: los mapas solo mostrarán puntos y la posición',
      'En apps\\api: npm run geo:import   (requiere internet una vez)',
    );
  }
  for (const [dir, label] of [
    ['visitor', 'del visitante'],
    ['rescuer', 'del rescatista'],
  ] as const) {
    const file = path.join(REPO_ROOT, 'apps', dir, 'src', 'components', 'map', 'leaflet-assets.ts');
    report(
      existsSync(file) ? 'OK' : 'AVISO',
      `Leaflet incluido en la app ${label}`,
      existsSync(file) ? 'el mapa no descarga código de internet' : `falta apps\\${dir}\\src\\components\\map\\leaflet-assets.ts`,
      `cd apps\\${dir}; npm run map:assets`,
    );
  }
  report('INFO', 'Mapa base (calles y relieve)', 'solo con internet; sin él se ven los caminos, los puntos y la posición GPS');
}

// API and panel

async function call(urlPath: string, init: RequestInit = {}): Promise<{ status: number; body: any }> {
  const response = await fetch(`${base}/api/v1${urlPath}`, { ...init, signal: AbortSignal.timeout(5000) });
  const text = await response.text();
  let body: unknown = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    // Not JSON: another program answers on this port.
  }
  return { status: response.status, body };
}

async function login(email: string, password: string, app: 'admin' | 'rescatista'): Promise<string | null> {
  const result = await call('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, app }),
  });
  report(
    result.status === 200 ? 'OK' : 'FALLA',
    `Inicio de sesión ${email}`,
    result.status === 200 ? app : result.body?.error?.message,
    'Las contraseñas de prueba salen de SEED_ADMIN_PASSWORD / SEED_RESCUER_PASSWORD; npm run db:seed recrea las cuentas que falten.',
  );
  return result.status === 200 ? result.body.token : null;
}

async function checkApi(): Promise<void> {
  let health: { status: number; body: any };
  try {
    health = await call('/health');
  } catch {
    report('FALLA', `API en ${base}`, 'no responde', 'En otra terminal: cd apps\\api; npm start');
    return;
  }
  if (health.body?.service !== 'mas-bosque-manu-api') {
    report(
      'FALLA',
      `API en ${base}`,
      'en ese puerto responde otro programa',
      'Cierra ese programa o cambia API_PORT en apps\\api\\.env.',
    );
    return;
  }
  report('OK', `API en ${base}`);
  report(
    health.body.ready ? 'OK' : 'FALLA',
    'La API consulta la base de datos',
    health.body.ready ? `esquema ${health.body.schemaVersion}, ${health.body.databaseLatencyMs} ms` : health.body.error,
  );
  if (!health.body.ready) return;

  const pack = await call('/public/content-pack');
  report(
    pack.status === 200 && pack.body?.tips?.length > 0 ? 'OK' : 'FALLA',
    'Contenido publicado para visitantes',
    `${pack.body?.trails?.length ?? 0} rutas, ${pack.body?.points?.length ?? 0} puntos, ${pack.body?.tips?.length ?? 0} consejos`,
    'Publica contenido en el panel (Contenido) o ejecuta npm run db:seed.',
  );
  const geo = await call('/public/geo');
  report(
    geo.status === 200 ? 'OK' : 'AVISO',
    'Capa de caminos servida por la API',
    geo.status === 200 ? `${geo.body?.features?.length ?? 0} elementos` : 'no disponible',
    'Falta db\\geo\\la-primavera.geojson (npm run geo:import).',
  );

  const adminToken = await login('admin@bosque.test', config.seedAdminPassword, 'admin');
  const alfaToken = await login('rescate.alfa@bosque.test', config.seedRescuerPassword, 'rescatista');
  await login('rescate.bravo@bosque.test', config.seedRescuerPassword, 'rescatista');
  if (adminToken) {
    const dashboard = await call('/admin/dashboard', { headers: { Authorization: `Bearer ${adminToken}` } });
    report(
      dashboard.status === 200 ? 'OK' : 'FALLA',
      'Panel de administración (datos)',
      `${dashboard.body?.kpis?.openIncidents ?? '?'} incidentes abiertos, ${dashboard.body?.kpis?.unassigned ?? '?'} sin asignar`,
    );
  }
  if (alfaToken) {
    const inbox = await call('/incidents?status=abiertos', { headers: { Authorization: `Bearer ${alfaToken}` } });
    report(inbox.status === 200 ? 'OK' : 'FALLA', 'Bandeja del rescatista', `${inbox.body?.items?.length ?? 0} incidentes visibles`);
  }

  const lan = lanAddresses()[0];
  if (lan && /\/\/(localhost|127\.0\.0\.1)[:/]/.test(`${base}/`)) {
    const url = `http://${lan.address}:${config.port}/api/v1/health`;
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(3000) });
      report(response.ok ? 'OK' : 'FALLA', `La API escucha en la red local (${url})`, 'comprobado desde esta laptop');
    } catch {
      report('FALLA', `La API escucha en la red local (${url})`, 'no responde', 'Revisa API_HOST=0.0.0.0 en apps\\api\\.env.');
    }
  }
}

async function checkPanel(): Promise<void> {
  for (const { port, how } of PANEL_PORTS) {
    try {
      const response = await fetch(`http://localhost:${port}/`, { signal: AbortSignal.timeout(2500) });
      if (response.ok && (await response.text()).includes('id="root"')) {
        report('OK', `Panel de administración en http://localhost:${port}`, how);
        return;
      }
    } catch {
      // Not running on this port.
    }
  }
  report('AVISO', 'Panel de administración', 'no está abierto', 'En otra terminal: cd apps\\admin; npm run dev');
}

// Network

function ruleNames(names: string[]): string {
  const unique = [...new Set(names)];
  return unique.length > 3 ? `${unique.slice(0, 3).join(', ')} y ${unique.length - 3} más` : unique.join(', ');
}

async function checkNetwork(): Promise<void> {
  const addresses = lanAddresses();
  if (addresses.length === 0) {
    report(
      'FALLA',
      'Red local',
      'la laptop no tiene una dirección IPv4 en ninguna red',
      'Conecta la laptop al Wi-Fi del router (no hace falta que el router tenga internet).',
    );
  } else {
    for (const { name, address } of addresses) {
      report('INFO', `${name}: ${address}`, `en los teléfonos: http://${address}:${config.port}`);
    }
    if (addresses.length > 1) {
      report(
        'AVISO',
        'Hay varias redes',
        'usa la dirección del adaptador conectado al router de los teléfonos; ignora VirtualBox, WSL o VPN',
      );
    }
  }

  if (process.platform !== 'win32' || addresses.length === 0) return;
  const profiles = readNetworkProfiles();
  if (!profiles) {
    report('INFO', 'Perfil de red de Windows', 'no se pudo leer');
    return;
  }
  const main = addresses[0];
  const profile = profiles.find((entry) => entry.interfaceAlias === main.name);
  const category: NetworkCategory = profile?.category ?? 'public';
  if (category === 'public') {
    report(
      'AVISO',
      `Perfil de red de "${main.name}"`,
      'Pública: Windows bloquea las conexiones de los teléfonos',
      `Solo en tu red, en PowerShell como administrador: Set-NetConnectionProfile -InterfaceAlias "${main.name}" -NetworkCategory Private`,
    );
  } else {
    report('OK', `Perfil de red de "${main.name}"`, `${CATEGORY_LABEL[category]}${profile?.name ? ` (${profile.name})` : ''}`);
  }

  const rules = readFirewallRules();
  if (!rules) {
    report('INFO', 'Firewall de Windows', 'no se pudieron leer las reglas');
    return;
  }
  // Windows matches the real file: with nvm, node.exe is reached through a link.
  const nodeExecutable = realpathSync.native(process.execPath);
  const ruleCommand =
    'En PowerShell como administrador: New-NetFirewallRule -DisplayName "Mas Bosque Manu (API, panel, Expo)" -Direction Inbound -Action Allow -Protocol TCP -LocalPort 4000,5173,8081,8082 -Profile Private';
  for (const { port, what, level } of [
    { port: config.port, what: 'la API', level: 'FALLA' as const },
    { port: 5173, what: 'el panel desde otro equipo', level: 'AVISO' as const },
  ]) {
    const result = evaluateInbound(rules, { port, program: nodeExecutable, category });
    const label = `Firewall, puerto ${port} (${what}) en el perfil ${CATEGORY_LABEL[category]}`;
    if (result.verdict === 'allowed') {
      report('OK', label, `permitido por: ${ruleNames(result.rules)}`);
    } else if (result.verdict === 'blocked') {
      report(
        level,
        label,
        `bloqueado por: ${ruleNames(result.rules)} (una regla de bloqueo gana a las de permiso)`,
        'En "Firewall de Windows con seguridad avanzada" → Reglas de entrada, deshabilita esa regla de bloqueo.',
      );
    } else {
      report(level, label, 'ninguna regla lo permite', ruleCommand);
    }
  }
  report('INFO', 'Prueba definitiva del firewall', `abrir http://${main.address}:${config.port}/api/v1/health en el navegador del teléfono`);
}

async function checkInternet(): Promise<void> {
  const online = (await tcpOpen('1.1.1.1', 443, 1500)) || (await tcpOpen('8.8.8.8', 53, 1500));
  report(
    'INFO',
    'Salida a internet',
    online
      ? 'sí. El sistema no la necesita; para la prueba aislada desconecta el cable de internet del router'
      : 'no. Es lo esperado en la prueba aislada: el sistema no la necesita',
  );
}

console.log('Más Bosque Manu · diagnóstico del servidor local (solo lectura)');

section('Este equipo');
checkNode();
checkDependencies();
checkEnvironment();
checkXampp();

section('Base de datos');
await checkDatabase();

section('Mapas');
checkMapFiles();

if (skipApi) {
  section('API y panel');
  report('INFO', 'Omitidos', '--skip-api');
} else {
  section(`API (${base})`);
  await checkApi();
  section('Panel de administración');
  await checkPanel();
}

if (!skipNetwork) {
  section('Red local');
  await checkNetwork();
  await checkInternet();
}

console.log('\nRecuerda');
console.log('  · Android: si avisa "Wi-Fi sin internet", elige "Mantener conexión" y apaga los datos móviles.');
console.log('  · Si cambia la IP de la laptop, escríbela de nuevo en las apps (Servidor del parque).');
console.log('  · Un SOS solo cuenta como recibido cuando la app muestra un folio MBM-….');

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
console.log(`\nResultado: ${plural(totals.FALLA, 'falla', 'fallas')}, ${plural(totals.AVISO, 'aviso', 'avisos')}.`);
console.log(totals.FALLA === 0 ? 'Todo listo.' : 'Corrige las fallas (líneas FALLA) y vuelve a ejecutar.');
process.exitCode = totals.FALLA === 0 ? 0 : 1;
