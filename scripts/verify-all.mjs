// One command to check that a change (for example a visual refinement) did not break the
// working system: wiring guards, type checks, lint, the API test suite (it needs MariaDB
// running), the admin smoke test and build, and an Android bundle of each phone app.
// It changes nothing in the repository; bundles go to a temporary folder.
//
//   node scripts/verify-all.mjs            everything (about 3–5 minutes)
//   node scripts/verify-all.mjs --quick    skip the Android bundles
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

// The real path, so a terminal that reports the drive as 'c:' instead of 'C:' does not give
// Vite two spellings of one file (the panel smoke test would load React twice).
const REPO = realpathSync.native(path.resolve(import.meta.dirname, '..'));
const quick = process.argv.includes('--quick');

// Code paths the screens must keep using. A visual change may move markup around, but
// these calls are what make the screens talk to the server, the SOS queue and the GPS.
// If one is renamed on purpose, update this list in the same change.
const GUARDS = [
  ['apps/visitor/src/components/layout.tsx', ['No contacta al 911'], 'the amber strip says on every screen that this is a local test'],
  ['apps/visitor/src/context/app-state.tsx', ['@/services/outbox', '@/services/location', '@/services/server'], 'app state uses the real SOS queue, GPS and server check'],
  ['apps/visitor/src/screens/sos/emergency-details-screen.tsx', ['submitSos'], 'Enviar alerta saves the SOS in the phone queue'],
  ['apps/visitor/src/screens/sos/emergency-status-screen.tsx', ['presentReport', 'retryDelivery', 'refreshReport'], 'the status comes from the server report'],
  ['apps/visitor/src/screens/sos/transmission-error-screen.tsx', ['retryDelivery'], 'Reintentar envío resends the same request (same id)'],
  ['apps/visitor/src/screens/home/home-screen.tsx', ['needsDelivery'], 'Home shows a pending request as pending'],
  ['apps/rescuer/src/context/app-state.tsx', ['@/services/api'], 'rescuer state reads and writes through the API'],
  ['apps/rescuer/src/screens/auth/login-screen.tsx', ['signIn'], 'sign-in goes to the API'],
  ['apps/rescuer/src/screens/alerts/alerts-screen.tsx', ['incidents', 'refreshIncidents'], 'the inbox lists incidents from the API'],
  ['apps/rescuer/src/screens/incident/incident-detail-screen.tsx', ['accept', 'useIncidentDetail', 'Prueba local'], 'accept goes to the API; test incidents are tagged'],
  ['apps/rescuer/src/screens/incident/update-status-screen.tsx', ['transition'], 'status changes go to the API'],
  ['apps/rescuer/src/screens/incident/close-incident-screen.tsx', ['transition'], 'closing goes to the API'],
  ['apps/admin/src/pages/login.tsx', ['useSession'], 'panel sign-in goes to the API'],
  ['apps/admin/src/pages/dashboard.tsx', ['useApi'], 'dashboard figures come from the API'],
  ['apps/admin/src/pages/incidents.tsx', ['useApi'], 'the incident table comes from the API'],
  ['apps/admin/src/pages/incident-detail.tsx', ['useApi'], 'incident detail and history come from the API'],
  ['apps/admin/src/components/admin-shell.tsx', ['Prueba local'], 'the panel says it shows local tests'],
  ['apps/visitor/src/components/map/map-html.ts', ['la-primavera.pmtiles', 'OpenStreetMap', 'useOnlineTiles'], 'the map reads the base map from the APK, keeps the attribution and the online fallback'],
  ['apps/rescuer/src/components/map/map-html.ts', ['la-primavera.pmtiles', 'OpenStreetMap', 'useOnlineTiles'], 'the map reads the base map from the APK, keeps the attribution and the online fallback'],
  ['apps/visitor/app.json', ['with-offline-basemap'], 'the APK build copies the offline base map'],
  ['apps/admin/src/pages/locations.tsx', ["method: 'DELETE'", '/admin/catalog/publish', 'onPick'], 'the admin adds points on the map, deletes them and publishes drafts'],
  ['apps/visitor/src/context/app-state.tsx', ['@/services/pack-changes', 'fetchPackVersion'], 'published map changes reach the phone and become a notice'],
  ['apps/visitor/src/screens/home/home-screen.tsx', ['PackUpdateNotice', 'lastUpdated'], 'Home shows the map update notice and when the information was updated'],
  ['apps/visitor/src/screens/map/offline-map-screen.tsx', ['PackUpdateNotice', 'lastUpdated'], 'the map shows the update notice and when the information was updated'],
  ['apps/rescuer/src/context/app-state.tsx', ['/public/content-pack', '@/services/pack-changes'], 'the rescuer app downloads the published park references and detects changes'],
  ['apps/rescuer/src/screens/map/incidents-map-screen.tsx', ['referencePins', 'MapUpdateNotice', 'lastUpdated'], 'the rescuer map shows park references, the update notice and their date'],
  ['apps/rescuer/src/screens/incident/incident-map-screen.tsx', ['referencePins'], 'the incident map shows the park references'],
  ['apps/rescuer/src/screens/alerts/alerts-screen.tsx', ['MapUpdateNotice'], 'the inbox tells the rescuer about map updates'],
  ['apps/rescuer/app.json', ['with-offline-basemap'], 'the APK build copies the offline base map'],
];

// External hosts the apps may name. Everything else must be local: a remote font, image or
// script would leave the screens incomplete on a network without internet. The tile server
// is the online fallback of the map; the others are attribution links.
const ALLOWED_HOSTS = new Set(['tile.openstreetmap.org', 'www.openstreetmap.org', 'leafletjs.com', 'protomaps.com']);
// Data modules only: components/mock-map.tsx is the illustrative fallback plan, not data.
const MOCK_IMPORT = /(^|\/)(fixtures?|mocks?|__mocks__|mock-data|demo-data|fake-data)(\/|\.|$)/i;

function plural(count, one, many) {
  return `${count} ${count === 1 ? one : many}`;
}

function sourceFiles(dir) {
  const result = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) result.push(...sourceFiles(full));
    else if (/\.(tsx?|css|html)$/.test(entry.name) && entry.name !== 'leaflet-assets.ts') result.push(full);
  }
  return result;
}

function isLocalHost(host) {
  return (
    host === 'localhost' ||
    host.startsWith('${') ||
    /^(127|10)\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host)
  );
}

function runGuards() {
  const problems = [];
  for (const [file, tokens, why] of GUARDS) {
    const full = path.join(REPO, file);
    if (!existsSync(full)) {
      problems.push(`${file} no existe (${why})`);
      continue;
    }
    const text = readFileSync(full, 'utf8');
    for (const token of tokens) {
      if (!text.includes(token)) problems.push(`${file} ya no contiene "${token}" (${why})`);
    }
  }
  const roots = ['apps/visitor/src', 'apps/rescuer/src', 'apps/admin/src', 'apps/admin/index.html'];
  for (const root of roots) {
    const full = path.join(REPO, root);
    if (!existsSync(full)) continue;
    const files = statSync(full).isDirectory() ? sourceFiles(full) : [full];
    for (const file of files) {
      const text = readFileSync(file, 'utf8');
      const relative = path.relative(REPO, file).replaceAll('\\', '/');
      for (const match of text.matchAll(/\bhttps?:\/\/(\$\{[^}]+\}|[A-Za-z0-9.-]+)/g)) {
        const host = match[1];
        if (!isLocalHost(host) && !ALLOWED_HOSTS.has(host)) {
          problems.push(`${relative} usa un recurso externo (${host}): sin internet no cargaría; usa un archivo local`);
        }
      }
      for (const match of text.matchAll(/(?:from\s+|require\(\s*|import\(\s*)['"]([^'"]+)['"]/g)) {
        if (MOCK_IMPORT.test(match[1])) problems.push(`${relative} importa datos simulados (${match[1]}): las pantallas deben leer la API`);
      }
      if (/\bisDemo\b/.test(text)) problems.push(`${relative} contiene "isDemo": volvieron los datos de demostración`);
    }
  }
  return problems;
}

function hasDependencies(app) {
  return existsSync(path.join(REPO, 'apps', app, 'node_modules'));
}

function run(label, app, command, env = {}) {
  if (!hasDependencies(app)) {
    return { label, status: 'OMITIDA', detail: `falta npm install en apps\\${app}` };
  }
  const started = Date.now();
  const result = spawnSync(command, {
    cwd: path.join(REPO, 'apps', app),
    shell: true,
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
    env: { ...process.env, ...env },
  });
  const seconds = Math.round((Date.now() - started) / 1000);
  const output = `${result.stdout ?? ''}${result.stderr ?? ''}`;
  if (result.status === 0) return { label, status: 'OK', detail: `${seconds} s` };
  return { label, status: 'FALLA', detail: `${seconds} s`, tail: output.trim().split(/\r?\n/).slice(-25).join('\n') };
}

const results = [];
const guardProblems = runGuards();
results.push({
  label: 'Guardas de conexión y recursos locales',
  status: guardProblems.length === 0 ? 'OK' : 'FALLA',
  detail: guardProblems.length === 0 ? `${GUARDS.length} archivos revisados` : plural(guardProblems.length, 'problema', 'problemas'),
  tail: guardProblems.join('\n'),
});
console.log(`${results[0].status.padEnd(7)} ${results[0].label} · ${results[0].detail}`);
if (results[0].tail) console.log(results[0].tail.replace(/^/gm, '        '));

const exportRoot = quick ? null : mkdtempSync(path.join(tmpdir(), 'mbm-verify-'));
const steps = [
  ['API: tipos', 'api', 'npm run typecheck'],
  ['API: pruebas (necesita MariaDB encendido)', 'api', 'npm test'],
  ['Panel: tipos, lint y prueba de render', 'admin', 'npm run check'],
  ['Panel: compilación', 'admin', 'npm run build'],
  ['Visitante: tipos', 'visitor', 'npm run typecheck'],
  ['Visitante: lint', 'visitor', 'npm run lint'],
  ['Rescatista: tipos', 'rescuer', 'npm run typecheck'],
  ['Rescatista: lint', 'rescuer', 'npm run lint'],
];
if (exportRoot) {
  for (const app of ['visitor', 'rescuer']) {
    steps.push([
      `${app === 'visitor' ? 'Visitante' : 'Rescatista'}: paquete Android (Metro)`,
      app,
      `npx expo export --platform android --output-dir "${path.join(exportRoot, app)}"`,
      { EXPO_OFFLINE: '1', EXPO_NO_TELEMETRY: '1', CI: '1' },
    ]);
  }
}

for (const [label, app, command, env] of steps) {
  const result = run(label, app, command, env);
  results.push(result);
  console.log(`${result.status.padEnd(7)} ${label} · ${result.detail}`);
  if (result.tail) console.log(result.tail.replace(/^/gm, '        '));
}
if (exportRoot) rmSync(exportRoot, { recursive: true, force: true });

const failed = results.filter((result) => result.status === 'FALLA').length;
const skipped = results.filter((result) => result.status === 'OMITIDA').length;
console.log(
  `\n${plural(results.length - failed - skipped, 'correcta', 'correctas')}, ${plural(failed, 'fallida', 'fallidas')}, ` +
    `${plural(skipped, 'omitida', 'omitidas')}${quick ? ' (sin paquetes Android: --quick)' : ''}.`,
);
if (failed === 0 && skipped === 0) console.log('Sin regresiones detectadas.');
process.exitCode = failed === 0 && skipped === 0 ? 0 : 1;
