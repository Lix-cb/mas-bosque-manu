import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, test } from 'node:test';

import { api, loginAs, rebuildTestDatabase, startServer, type TestServer } from './helpers.ts';

// The rescuer's own code (services/content-pack.ts) builds its map pins from the same
// content pack the visitor downloads. Loaded by URL so the API's TypeScript settings
// do not type-check app files; these local types describe what the test uses.
type MapPin = { id: string; lat: number; lng: number; label: string; color?: string; size?: number };
type ContentPack = { version: string; publishedAt?: string | null; geo?: unknown; trails: unknown[]; points: unknown[]; tips: unknown[] };
type ParkReference = { key: string; kind: string; name: string; lat: number | null; lng: number | null };

const rescuer = (await import(new URL('../../rescuer/src/services/content-pack.ts', import.meta.url).href)) as {
  isContentPack: (value: unknown) => value is ContentPack;
  isStoredReferences: (value: unknown) => boolean;
  forReferences: (pack: ContentPack) => ContentPack;
  parkReferences: (pack: ContentPack) => ParkReference[];
  referencePins: (references: ParkReference[]) => MapPin[];
  lastUpdated: (stored: { pack: ContentPack; savedAt: string }) => { at: string; isPublication: boolean };
};

let server: TestServer;
let base: string;
let adminToken: string;

async function rescuerPins(): Promise<MapPin[]> {
  const pack = (await api(base, '/public/content-pack')).body;
  assert.ok(rescuer.isContentPack(pack));
  return rescuer.referencePins(rescuer.parkReferences(rescuer.forReferences(pack as ContentPack)));
}

before(async () => {
  await rebuildTestDatabase();
  server = await startServer();
  base = server.baseUrl;
  adminToken = await loginAs(base, 'admin');
});

after(async () => {
  await server.close();
});

test('both phone apps detect map changes with the same code', () => {
  const visitor = readFileSync(new URL('../../visitor/src/services/pack-changes.ts', import.meta.url));
  const rescuerCopy = readFileSync(new URL('../../rescuer/src/services/pack-changes.ts', import.meta.url));
  assert.ok(visitor.equals(rescuerCopy), 'apps/visitor and apps/rescuer pack-changes.ts must stay identical');
});

test('published references become rescuer map pins; drafts and unplaced points do not', async () => {
  const zone = await api(base, '/admin/points', {
    token: adminToken,
    body: { name: 'Zona de riesgo para rescate', category: 'lugar', kind: 'riesgo', latitude: 20.652, longitude: -103.571 },
  });
  assert.equal(zone.status, 201, zone.text);
  const zonePin = `ref:point:${zone.body.point.id}`;
  assert.ok(!(await rescuerPins()).some((pin) => pin.id === zonePin), 'a draft never reaches the rescuer');

  await api(base, '/admin/catalog/publish', { token: adminToken, body: { points: [zone.body.point.id] } });
  const kit = await api(base, '/admin/points', {
    token: adminToken,
    body: {
      name: 'Kit para rescate',
      category: 'lugar',
      kind: 'kit',
      kit: { contents: 'Férula y vendas' },
      latitude: 20.653,
      longitude: -103.572,
      status: 'publicado',
    },
  });
  const trail = await api(base, '/admin/trails', {
    token: adminToken,
    body: { name: 'Ruta para rescate', latitude: 20.654, longitude: -103.573, status: 'publicado' },
  });

  const pins = await rescuerPins();
  const byId = new Map(pins.map((pin) => [pin.id, pin]));
  assert.deepEqual(
    { label: byId.get(zonePin)?.label, color: byId.get(zonePin)?.color, size: byId.get(zonePin)?.size },
    { label: 'Zona de riesgo · Zona de riesgo para rescate', color: '#D97706', size: 7 },
  );
  assert.equal(byId.get(`ref:point:${kit.body.point.id}`)?.color, '#D93636');
  assert.equal(byId.get(`ref:trail:${trail.body.trail.id}`)?.color, '#146B45');
  // Seed points without validated coordinates are not drawn.
  assert.ok(!byId.has('ref:point:senal-m07'));
  assert.ok(pins.every((pin) => pin.id.startsWith('ref:')), 'park pins never look like incident pins');

  // Deleted in the panel: gone from the rescuer map at the next download.
  await api(base, `/admin/points/${kit.body.point.id}`, { method: 'DELETE', token: adminToken });
  assert.ok(!(await rescuerPins()).some((pin) => pin.id === `ref:point:${kit.body.point.id}`));
});

test('the rescuer keeps a small copy with its publication date', async () => {
  const pack = (await api(base, '/public/content-pack')).body as ContentPack;
  const kept = rescuer.forReferences(pack);
  assert.equal(kept.geo, null);
  assert.deepEqual(kept.tips, []);
  assert.equal(kept.points.length, pack.points.length);
  const stored = { pack: kept, savedAt: new Date().toISOString() };
  assert.ok(rescuer.isStoredReferences(JSON.parse(JSON.stringify(stored))));
  assert.deepEqual(rescuer.lastUpdated(stored), { at: pack.publishedAt, isPublication: true });
  assert.ok(JSON.stringify(kept).length < JSON.stringify(pack).length / 4, 'without the paths layer the copy is small');
});
