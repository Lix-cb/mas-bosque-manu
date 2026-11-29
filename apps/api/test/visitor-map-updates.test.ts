import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';

import { api, loginAs, rebuildTestDatabase, startServer, type TestServer } from './helpers.ts';

// The visitor's own code (services/content-pack.ts and services/pack-changes.ts) runs
// against the real API. They are loaded by URL so the API's TypeScript settings do not
// type-check app files; these local types describe what the test uses.
type PackPoint = { id: string; kind: string; name: string; category: string; latitude?: number | null; longitude?: number | null };
type ContentPack = {
  version: string;
  publishedAt?: string | null;
  trails: { id: string; name: string }[];
  points: PackPoint[];
  tips: { id: string }[];
};
type PackChange = {
  key: string;
  type: 'trail' | 'point';
  id: string;
  kind: string;
  category: 'rutas' | 'lugares' | 'senales';
  name: string;
  change: 'nuevo' | 'modificado' | 'retirado';
  located: boolean;
};
type PackUpdate = { version: string; publishedAt: string | null; receivedAt: string; changes: PackChange[]; tips: string[] };
type CatalogEntry = { key: string; category: string; kind: string; name: string; badge: string; lat: number | null; lng: number | null };

const contentPack = (await import(new URL('../../visitor/src/services/content-pack.ts', import.meta.url).href)) as {
  fetchContentPack: (baseUrl: string) => Promise<ContentPack>;
  fetchPackVersion: (baseUrl: string) => Promise<{ version: string; publishedAt: string | null } | null>;
  buildCatalog: (pack: ContentPack) => CatalogEntry[];
};
const packChanges = (await import(new URL('../../visitor/src/services/pack-changes.ts', import.meta.url).href)) as {
  diffPacks: (previous: ContentPack, next: ContentPack) => { changes: PackChange[]; tips: string[] };
  mergeUpdates: (previous: PackUpdate | null, next: PackUpdate) => PackUpdate;
  describeCounts: (update: PackUpdate) => string;
  includesRisk: (update: PackUpdate) => boolean;
};

let server: TestServer;
let serverOpen = false;
let base: string;
let origin: string;
let adminToken: string;
let phoneDir: string;

// The phone's storage: the copy survives the server going away.
const savePack = (pack: ContentPack) => writeFileSync(path.join(phoneDir, 'pack.json'), JSON.stringify({ pack }));
const savedPack = (): ContentPack => (JSON.parse(readFileSync(path.join(phoneDir, 'pack.json'), 'utf8')) as { pack: ContentPack }).pack;

function updateFrom(previous: ContentPack, next: ContentPack): PackUpdate {
  const diff = packChanges.diffPacks(previous, next);
  return { version: next.version, publishedAt: next.publishedAt ?? null, receivedAt: new Date().toISOString(), ...diff };
}

const summary = (update: PackUpdate) =>
  update.changes.map((change) => `${change.change}:${change.category}:${change.kind}:${change.id}`).sort();

before(async () => {
  await rebuildTestDatabase();
  server = await startServer();
  serverOpen = true;
  base = server.baseUrl;
  origin = base.replace(/\/api\/v1$/, '');
  adminToken = await loginAs(base, 'admin');
  phoneDir = mkdtempSync(path.join(tmpdir(), 'mbm-visitor-phone-'));
});

after(async () => {
  if (serverOpen) await server.close();
  rmSync(phoneDir, { recursive: true, force: true });
});

describe('map updates from the panel to the visitor phone', () => {
  let zoneId = '';
  let firstUpdate: PackUpdate | null = null;

  test('admin adds a point → publishes → the phone detects, downloads and lists it as new', async () => {
    // Before riding, the visitor downloads the forest information.
    const first = await contentPack.fetchContentPack(origin);
    assert.ok(first.publishedAt, 'the copy says when the park published it');
    savePack(first);

    // A draft placed on the map does not reach visitors.
    const created = await api(base, '/admin/points', {
      token: adminToken,
      body: {
        name: 'Zona de riesgo de prueba',
        category: 'lugar',
        kind: 'riesgo',
        description: 'Piso suelto: rodea por el camino norte.',
        latitude: 20.6602,
        longitude: -103.5711,
      },
    });
    assert.equal(created.status, 201, created.text);
    zoneId = created.body.point.id;
    assert.equal((await contentPack.fetchPackVersion(origin))?.version, first.version);

    // "Publicar cambios" in the panel.
    const published = await api(base, '/admin/catalog/publish', { token: adminToken, body: { points: [zoneId] } });
    assert.equal(published.status, 200, published.text);

    // The phone's periodic check sees a new version, with its publication date.
    const remote = await contentPack.fetchPackVersion(origin);
    assert.ok(remote && remote.version !== first.version);
    assert.equal(remote.publishedAt, published.body.release.publishedAt);

    const second = await contentPack.fetchContentPack(origin);
    firstUpdate = packChanges.mergeUpdates(null, updateFrom(savedPack(), second));
    assert.deepEqual(summary(firstUpdate), [`nuevo:lugares:riesgo:${zoneId}`]);
    assert.equal(firstUpdate.changes[0].located, true);
    assert.equal(packChanges.describeCounts(firstUpdate), '1 nuevo');
    assert.equal(packChanges.includesRisk(firstUpdate), true);
    savePack(second);
  });

  test('trails, places, kits and signs: new, edited and removed records are all reported', async () => {
    const before = savedPack();
    const trail = await api(base, '/admin/trails', {
      token: adminToken,
      body: { name: 'Ruta nueva de prueba', latitude: 20.65, longitude: -103.56, status: 'publicado' },
    });
    const kit = await api(base, '/admin/points', {
      token: adminToken,
      body: {
        name: 'Kit médico de prueba',
        category: 'lugar',
        kind: 'kit',
        kit: { contents: 'Vendas, gasas y suero' },
        latitude: 20.651,
        longitude: -103.561,
        status: 'publicado',
      },
    });
    const sign = await api(base, '/admin/points', {
      token: adminToken,
      body: { name: 'Señal de prueba', category: 'senal', kind: 'senal', status: 'publicado' },
    });
    for (const response of [trail, kit, sign]) assert.equal(response.status, 201, response.text);

    // The risk zone moves, and a published seed point is retired.
    assert.equal(
      (await api(base, `/admin/points/${zoneId}`, { method: 'PATCH', token: adminToken, body: { latitude: 20.661, longitude: -103.5702 } })).status,
      200,
    );
    assert.equal(
      (await api(base, '/admin/points/mirador-tepopote', { method: 'PATCH', token: adminToken, body: { status: 'retirado' } })).status,
      200,
    );

    const next = await contentPack.fetchContentPack(origin);
    const update = updateFrom(before, next);
    assert.deepEqual(summary(update), [
      `modificado:lugares:riesgo:${zoneId}`,
      `nuevo:lugares:kit:${kit.body.point.id}`,
      `nuevo:rutas:ruta:${trail.body.trail.id}`,
      `nuevo:senales:senal:${sign.body.point.id}`,
      'retirado:lugares:mirador:mirador-tepopote',
    ]);
    // Risk zones that are still on the map head the notice.
    assert.equal(update.changes[0].kind, 'riesgo');

    // Not dismissed yet: the zone is still "new" to the visitor, with its latest data.
    const merged = packChanges.mergeUpdates(firstUpdate, update);
    assert.equal(merged.changes.find((change) => change.id === zoneId)?.change, 'nuevo');
    assert.equal(packChanges.describeCounts(merged), '4 nuevos · 1 retirado');
    savePack(next);
  });

  test('a point added and deleted before the visitor looks leaves nothing to report', async () => {
    const before = savedPack();
    const created = await api(base, '/admin/points', {
      token: adminToken,
      body: { name: 'Acceso temporal de prueba', category: 'lugar', kind: 'acceso', status: 'publicado' },
    });
    const id = created.body.point.id as string;
    const added = updateFrom(before, await contentPack.fetchContentPack(origin));
    assert.deepEqual(summary(added), [`nuevo:lugares:acceso:${id}`]);

    assert.equal((await api(base, `/admin/points/${id}`, { method: 'DELETE', token: adminToken })).status, 200);
    const after = await contentPack.fetchContentPack(origin);
    const removed = updateFrom(before, after);
    assert.equal(removed.changes.length, 0);
    assert.equal(packChanges.mergeUpdates(added, updateFrom(withPoint(before, id), after)).changes.length, 0);
    savePack(after);
  });

  test('without the server, the saved copy keeps every published point and its position', async () => {
    await server.close();
    serverOpen = false;
    assert.equal(await contentPack.fetchPackVersion(origin), null, 'no server: no update, and no error');

    const catalog = contentPack.buildCatalog(savedPack());
    const zone = catalog.find((entry) => entry.key === `point:${zoneId}`);
    assert.ok(zone, 'the risk zone is still on the phone');
    assert.deepEqual([zone.lat, zone.lng], [20.661, -103.5702]);
    assert.equal(zone.badge, 'Zona de riesgo · Referencia local');
    assert.ok(catalog.some((entry) => entry.category === 'rutas' && entry.name === 'Ruta nueva de prueba'));
    assert.ok(catalog.some((entry) => entry.kind === 'kit' && entry.name === 'Kit médico de prueba'));
    assert.ok(catalog.some((entry) => entry.category === 'senales' && entry.name === 'Señal de prueba'));
    assert.ok(!catalog.some((entry) => entry.key === 'point:mirador-tepopote'), 'retired points leave the phone');
  });
});

/** The copy as it was right after `id` was added (to merge "added" with "deleted"). */
function withPoint(pack: ContentPack, id: string): ContentPack {
  return {
    ...pack,
    version: `${pack.version}+${id}`,
    points: [...pack.points, { id, kind: 'acceso', name: 'Acceso temporal de prueba', category: 'lugar' }],
  };
}
