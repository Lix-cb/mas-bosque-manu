import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';

import { migrationVersions } from '../src/db/migrate.ts';
import { selectOne, type RowDataPacket } from '../src/db/pool.ts';
import { runSeed } from '../src/db/run-seed.ts';
import { PASSWORDS, api, loginAs, rebuildTestDatabase, sosBody, startServer, testDb, type TestServer } from './helpers.ts';

let server: TestServer;
let base: string;
let adminToken: string;
let alfaToken: string;
let bravoToken: string;

async function count(sql: string, params: unknown[] = []): Promise<number> {
  const row = await selectOne<RowDataPacket & { total: number }>(server.pool, sql, params);
  return Number(row?.total ?? 0);
}

before(async () => {
  await rebuildTestDatabase();
  server = await startServer();
  base = server.baseUrl;
  adminToken = await loginAs(base, 'admin');
  alfaToken = await loginAs(base, 'alfa');
  bravoToken = await loginAs(base, 'bravo');
});

after(async () => {
  await server.close();
});

describe('health and setup', () => {
  test('health distinguishes the API from the database', async () => {
    const response = await api(base, '/health');
    assert.equal(response.status, 200);
    assert.equal(response.body.api, 'ok');
    assert.equal(response.body.database, 'ok');
    assert.equal(response.body.ready, true);
    assert.equal(response.body.schemaVersion, (await migrationVersions()).at(-1));
  });

  test('running the seed again inserts nothing and keeps edits', async () => {
    const contents = await api(base, '/admin/contents', { token: adminToken });
    const water = contents.body.items.find((item: { slug: string }) => item.slug === 'lleva-suficiente-agua');
    const edited = await api(base, `/admin/contents/${water.id}`, {
      method: 'PATCH',
      token: adminToken,
      body: { body: 'Texto editado por el equipo antes de volver a sembrar.' },
    });
    assert.equal(edited.status, 200);

    const before = await count('SELECT COUNT(*) AS total FROM incidents');
    const rerun = await runSeed(testDb, PASSWORDS);
    assert.equal(rerun.inserted, 0);
    assert.equal(await count('SELECT COUNT(*) AS total FROM incidents'), before);

    const after = await api(base, '/admin/contents', { token: adminToken });
    const kept = after.body.items.find((item: { slug: string }) => item.slug === 'lleva-suficiente-agua');
    assert.equal(kept.body, 'Texto editado por el equipo antes de volver a sembrar.');
  });
});

describe('authentication and roles', () => {
  test('wrong password is rejected', async () => {
    const response = await api(base, '/auth/login', {
      body: { email: 'rescate.alfa@bosque.test', password: 'incorrecta', app: 'rescatista' },
    });
    assert.equal(response.status, 401);
    assert.equal(response.body.error.code, 'INVALID_CREDENTIALS');
  });

  test('a rescuer account cannot open the admin panel', async () => {
    const response = await api(base, '/auth/login', {
      body: { email: 'rescate.alfa@bosque.test', password: PASSWORDS.rescuer, app: 'admin' },
    });
    assert.equal(response.status, 403);
    assert.equal(response.body.error.code, 'WRONG_APP');
  });

  test('admin endpoints require an admin session', async () => {
    assert.equal((await api(base, '/admin/dashboard')).status, 401);
    assert.equal((await api(base, '/admin/dashboard', { token: alfaToken })).status, 403);
    assert.equal((await api(base, '/admin/dashboard', { token: adminToken })).status, 200);
  });

  test('a session can be restored and closed', async () => {
    const token = await loginAs(base, 'alfa');
    const me = await api(base, '/auth/me', { token });
    assert.equal(me.status, 200);
    assert.equal(me.body.staff.email, 'rescate.alfa@bosque.test');
    assert.equal(me.body.staff.teamName, 'Equipo Alfa');
    assert.equal((await api(base, '/auth/logout', { method: 'POST', token })).status, 204);
    assert.equal((await api(base, '/auth/me', { token })).status, 401);
  });
});

describe('SOS from the visitor app across the three clients', () => {
  const sos = sosBody();
  let folio = '';
  let dashboardBefore: Record<string, number>;

  test('the server stores the SOS once and returns a stable folio', async () => {
    dashboardBefore = (await api(base, '/admin/dashboard', { token: adminToken })).body.kpis;

    const first = await api(base, '/public/sos', { body: sos });
    assert.equal(first.status, 201);
    folio = first.body.report.folio;
    assert.match(folio, /^MBM-\d{4,}$/);
    assert.equal(first.body.report.status, 'nueva');

    // Same request again, as if the first response had been lost.
    const retry = await api(base, '/public/sos', { body: sos });
    assert.equal(retry.status, 200);
    assert.equal(retry.body.created, false);
    assert.equal(retry.body.report.folio, folio);

    assert.equal(await count('SELECT COUNT(*) AS total FROM incidents WHERE client_request_id = ?', [sos.clientRequestId]), 1);
    assert.equal(
      await count(
        "SELECT COUNT(*) AS total FROM incident_events e JOIN incidents i ON i.id = e.incident_id WHERE i.folio = ? AND e.event_type = 'creado'",
        [folio],
      ),
      1,
    );
  });

  test('the same request id with another secret is refused without leaking data', async () => {
    const response = await api(base, '/public/sos', { body: { ...sos, reportSecret: 'x'.repeat(43) } });
    assert.equal(response.status, 409);
    assert.equal(response.body.error.code, 'REQUEST_ID_IN_USE');
    assert.equal(response.body.report, undefined);
  });

  test('the visitor needs the private secret to read the status', async () => {
    assert.equal((await api(base, `/public/sos/${sos.clientRequestId}`)).status, 401);
    const wrong = await api(base, `/public/sos/${sos.clientRequestId}`, { headers: { 'X-Report-Secret': 'y'.repeat(43) } });
    assert.equal(wrong.status, 404);
    const ok = await api(base, `/public/sos/${sos.clientRequestId}`, { headers: { 'X-Report-Secret': sos.reportSecret } });
    assert.equal(ok.status, 200);
    assert.equal(ok.body.folio, folio);
    // Knowing the folio alone is not enough: there is no public lookup by folio.
    assert.equal((await api(base, `/public/sos/${folio}`, { headers: { 'X-Report-Secret': sos.reportSecret } })).status, 400);
  });

  test('both rescuers and the admin see the same folio without signing in again', async () => {
    for (const token of [alfaToken, bravoToken]) {
      const inbox = await api(base, '/incidents?status=abiertos', { token });
      assert.ok(inbox.body.items.some((item: { folio: string }) => item.folio === folio));
    }
    const table = await api(base, '/incidents?order=recientes&limit=5', { token: adminToken });
    assert.equal(table.body.items[0].folio, folio);

    const dashboard = (await api(base, '/admin/dashboard', { token: adminToken })).body.kpis;
    assert.equal(dashboard.openIncidents, dashboardBefore.openIncidents + 1);
    assert.equal(dashboard.unassigned, dashboardBefore.unassigned + 1);
  });

  test('when two rescuers accept at once, exactly one gets it', async () => {
    const [alfa, bravo] = await Promise.all([
      api(base, `/incidents/${folio}/accept`, { token: alfaToken, body: { actionId: crypto.randomUUID() } }),
      api(base, `/incidents/${folio}/accept`, { token: bravoToken, body: { actionId: crypto.randomUUID() } }),
    ]);
    const statuses = [alfa.status, bravo.status].sort();
    assert.deepEqual(statuses, [200, 409]);
    const loser = alfa.status === 409 ? alfa : bravo;
    const winner = alfa.status === 200 ? alfa : bravo;
    assert.equal(loser.body.error.code, 'ALREADY_ASSIGNED');
    assert.match(loser.body.error.message, /ya aceptó este incidente/);
    assert.equal(winner.body.incident.status, 'recibido');
    assert.equal(
      await count(
        "SELECT COUNT(*) AS total FROM incident_events e JOIN incidents i ON i.id = e.incident_id WHERE i.folio = ? AND e.event_type = 'aceptado'",
        [folio],
      ),
      1,
    );
  });

  test('the server enforces the lifecycle and records each step once', async () => {
    const detail = await api(base, `/incidents/${folio}`, { token: adminToken });
    const ownerToken = detail.body.incident.assignee.teamId === 'alfa' ? alfaToken : bravoToken;
    const otherToken = ownerToken === alfaToken ? bravoToken : alfaToken;

    // Skipping "despachado" is not allowed.
    const skip = await api(base, `/incidents/${folio}/transition`, {
      token: ownerToken,
      body: { toStatus: 'en_sitio', actionId: crypto.randomUUID() },
    });
    assert.equal(skip.status, 409);
    assert.equal(skip.body.error.code, 'INVALID_TRANSITION');

    // The other rescuer cannot change someone else's incident.
    const intruder = await api(base, `/incidents/${folio}/transition`, {
      token: otherToken,
      body: { toStatus: 'despachado', actionId: crypto.randomUUID() },
    });
    assert.equal(intruder.status, 403);

    const dispatchAction = crypto.randomUUID();
    const dispatch = await api(base, `/incidents/${folio}/transition`, {
      token: ownerToken,
      body: { toStatus: 'despachado', expectedStatus: 'recibido', note: 'Salimos del Acceso Norte', actionId: dispatchAction },
    });
    assert.equal(dispatch.status, 200);
    assert.equal(dispatch.body.incident.status, 'despachado');

    // A retry of the same action (lost response) does not duplicate the event.
    const replay = await api(base, `/incidents/${folio}/transition`, {
      token: ownerToken,
      body: { toStatus: 'despachado', expectedStatus: 'recibido', actionId: dispatchAction },
    });
    assert.equal(replay.status, 200);
    assert.equal(replay.body.replayed, true);

    // A stale client that still thinks it is "recibido" gets a clear conflict.
    const stale = await api(base, `/incidents/${folio}/transition`, {
      token: ownerToken,
      body: { toStatus: 'despachado', expectedStatus: 'recibido', actionId: crypto.randomUUID() },
    });
    assert.equal(stale.status, 409);
    assert.equal(stale.body.error.code, 'STATUS_CHANGED');

    const onSite = await api(base, `/incidents/${folio}/transition`, {
      token: ownerToken,
      body: { toStatus: 'en_sitio', expectedStatus: 'despachado', actionId: crypto.randomUUID() },
    });
    assert.equal(onSite.status, 200);

    const closed = await api(base, `/incidents/${folio}/transition`, {
      token: ownerToken,
      body: { toStatus: 'cerrado', expectedStatus: 'en_sitio', note: 'Atendido sin traslado', actionId: crypto.randomUUID() },
    });
    assert.equal(closed.status, 200);
    assert.equal(closed.body.incident.status, 'cerrado');
    assert.equal(closed.body.incident.resolution, 'atendido_en_sitio');

    const events = closed.body.incident.events.map((event: { type: string; toStatus: string }) => `${event.type}:${event.toStatus}`);
    assert.deepEqual(events, ['creado:nueva', 'aceptado:recibido', 'estado:despachado', 'estado:en_sitio', 'cierre:cerrado']);
  });

  test('the visitor and the admin see the result and the history', async () => {
    const report = await api(base, `/public/sos/${sos.clientRequestId}`, { headers: { 'X-Report-Secret': sos.reportSecret } });
    assert.equal(report.body.status, 'cerrado');
    assert.match(report.body.assigneeLabel, /^Equipo (Alfa|Bravo)$/);
    assert.deepEqual(
      report.body.timeline.map((step: { status: string }) => step.status),
      ['nueva', 'recibido', 'despachado', 'en_sitio', 'cerrado'],
    );

    const detail = await api(base, `/incidents/${folio}`, { token: adminToken });
    const accept = detail.body.incident.events.find((event: { type: string }) => event.type === 'aceptado');
    assert.match(accept.actor.displayName, /^Operador (Alfa|Bravo)$/);
    assert.ok(detail.body.incident.events.every((event: { createdAt: string }) => !Number.isNaN(Date.parse(event.createdAt))));
  });

  test('the history survives a backend restart', async () => {
    await server.close();
    server = await startServer();
    base = server.baseUrl;
    const detail = await api(base, `/incidents/${folio}`, { token: adminToken });
    assert.equal(detail.status, 200);
    assert.equal(detail.body.incident.status, 'cerrado');
    assert.equal(detail.body.incident.events.length, 5);
  });
});

describe('concurrency', () => {
  test('ten simultaneous accept races always produce exactly one owner', async () => {
    for (let round = 0; round < 10; round += 1) {
      const created = await api(base, '/public/sos', { body: sosBody({ location: null, description: null }) });
      const folio = created.body.report.folio;
      const results = await Promise.all(
        [alfaToken, bravoToken, alfaToken, bravoToken].map((token) =>
          api(base, `/incidents/${folio}/accept`, { token, body: { actionId: crypto.randomUUID() } }),
        ),
      );
      const owners = new Set(results.filter((r) => r.status === 200).map((r) => r.body.incident.assignee.id));
      assert.equal(owners.size, 1, `round ${round}: ${results.map((r) => r.status).join(',')}`);
      assert.ok(results.every((r) => r.status === 200 || r.body.error.code === 'ALREADY_ASSIGNED'));
      assert.equal(
        await count(
          "SELECT COUNT(*) AS total FROM incident_events e JOIN incidents i ON i.id = e.incident_id WHERE i.folio = ? AND e.event_type = 'aceptado'",
          [folio],
        ),
        1,
      );
    }
  });
});

describe('rescuer permissions', () => {
  test('a rescuer cannot read an incident assigned to another team', async () => {
    // MBM-0249 is assigned to Operador Alfa in the seed.
    const response = await api(base, '/incidents/MBM-0249', { token: bravoToken });
    assert.equal(response.status, 403);
    assert.equal(response.body.error.code, 'INCIDENT_NOT_VISIBLE');
    const inbox = await api(base, '/incidents', { token: bravoToken });
    assert.ok(!inbox.body.items.some((item: { folio: string }) => item.folio === 'MBM-0249'));
  });

  test('the visibility setting changes what rescuers can read', async () => {
    const current = (await api(base, '/admin/settings', { token: adminToken })).body.settings;
    await api(base, '/admin/settings', { method: 'PUT', token: adminToken, body: { ...current, rescuerVisibility: 'todos' } });
    assert.equal((await api(base, '/incidents/MBM-0249', { token: bravoToken })).status, 200);
    await api(base, '/admin/settings', { method: 'PUT', token: adminToken, body: current });
    assert.equal((await api(base, '/incidents/MBM-0249', { token: bravoToken })).status, 403);
  });

  test('a deactivated account loses access immediately', async () => {
    const staff = await api(base, '/admin/staff', { token: adminToken });
    const bravo = staff.body.items.find((item: { email: string }) => item.email === 'rescate.bravo@bosque.test');

    assert.equal((await api(base, `/admin/staff/${bravo.id}/deactivate`, { method: 'POST', token: adminToken })).status, 200);
    const denied = await api(base, '/incidents', { token: bravoToken });
    assert.equal(denied.status, 401);
    const relogin = await api(base, '/auth/login', {
      body: { email: 'rescate.bravo@bosque.test', password: PASSWORDS.rescuer, app: 'rescatista' },
    });
    assert.equal(relogin.status, 403);
    assert.equal(relogin.body.error.code, 'ACCOUNT_DISABLED');

    await api(base, `/admin/staff/${bravo.id}/activate`, { method: 'POST', token: adminToken });
    bravoToken = await loginAs(base, 'bravo');
  });

  test('an admin can assign, and only to an active rescuer', async () => {
    const created = await api(base, '/incidents', {
      token: adminToken,
      body: { title: 'Reporte por radio', category: 'caida', priority: 'media', pointId: 'senal-m03' },
    });
    assert.equal(created.status, 201);
    const folio = created.body.incident.folio;
    const staff = (await api(base, '/admin/staff', { token: adminToken })).body.items;
    const bravo = staff.find((item: { email: string }) => item.email === 'rescate.bravo@bosque.test');
    const admin = staff.find((item: { email: string }) => item.email === 'admin@bosque.test');

    const wrong = await api(base, `/incidents/${folio}/assign`, { token: adminToken, body: { staffId: admin.id, actionId: crypto.randomUUID() } });
    assert.equal(wrong.status, 400);
    const assigned = await api(base, `/incidents/${folio}/assign`, { token: adminToken, body: { staffId: bravo.id, actionId: crypto.randomUUID() } });
    assert.equal(assigned.status, 200);
    assert.equal(assigned.body.incident.status, 'recibido');
    assert.equal(assigned.body.incident.assignee.displayName, 'Operador Bravo');
    // Rescuers cannot assign.
    assert.equal((await api(base, `/incidents/${folio}/assign`, { token: alfaToken, body: { staffId: bravo.id, actionId: crypto.randomUUID() } })).status, 403);
  });
});

describe('published content and the visitor download', () => {
  test('edits and publications reach the content pack, drafts never do', async () => {
    const before = (await api(base, '/public/content-pack')).body;
    assert.ok(!before.tips.some((tip: { id: string }) => tip.id === 'en-una-emergencia'));

    const contents = (await api(base, '/admin/contents', { token: adminToken })).body.items;
    const draft = contents.find((item: { slug: string }) => item.slug === 'en-una-emergencia');
    const battery = contents.find((item: { slug: string }) => item.slug === 'cuida-tu-bateria');

    await api(base, `/admin/contents/${battery.id}`, { method: 'PATCH', token: adminToken, body: { body: 'Activa el ahorro de energía.' } });
    const afterEdit = (await api(base, '/public/content-pack')).body;
    assert.notEqual(afterEdit.version, before.version);
    assert.equal(afterEdit.tips.find((tip: { id: string }) => tip.id === 'cuida-tu-bateria').body, 'Activa el ahorro de energía.');
    assert.ok(!afterEdit.tips.some((tip: { id: string }) => tip.id === 'en-una-emergencia'));

    await api(base, `/admin/contents/${draft.id}`, { method: 'PATCH', token: adminToken, body: { status: 'publicado' } });
    const afterPublish = (await api(base, '/public/content-pack')).body;
    assert.ok(afterPublish.tips.some((tip: { id: string }) => tip.id === 'en-una-emergencia'));

    const version = (await api(base, '/public/content-pack/version')).body.version;
    assert.equal(version, afterPublish.version);
  });

  test('retired points disappear from the pack but keep incident history', async () => {
    const retire = await api(base, '/admin/points/senal-m03', { method: 'PATCH', token: adminToken, body: { status: 'retirado' } });
    assert.equal(retire.status, 200);
    const pack = (await api(base, '/public/content-pack')).body;
    assert.ok(!pack.points.some((point: { id: string }) => point.id === 'senal-m03'));
    assert.ok(retire.body.point.incidentCount >= 1);
    await api(base, '/admin/points/senal-m03', { method: 'PATCH', token: adminToken, body: { status: 'publicado' } });
  });
});

describe('reports', () => {
  test('the CSV export follows the selected filters', async () => {
    const response = await fetch(`${base}/admin/reports/incidents.csv?range=30&status=abiertos`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type') ?? '', /text\/csv/);
    assert.match(response.headers.get('content-disposition') ?? '', /incidentes-30-dias-abiertos-/);
    const csv = await response.text();
    const lines = csv.trim().split('\r\n');
    assert.ok(lines[0].includes('folio,recibido,categoria'));
    assert.ok(lines.slice(1).every((line) => !line.includes('"Cerrado"')));
    assert.ok(csv.includes('MBM-0248'));
  });

  test('report totals come from the database', async () => {
    const report = (await api(base, '/admin/reports?range=anio', { token: adminToken })).body;
    const total = await count('SELECT COUNT(*) AS total FROM incidents WHERE received_at >= ?', [new Date(report.from)]);
    assert.equal(report.totals.incidents, total);
    assert.equal(report.series.reduce((sum: number, point: { value: number }) => sum + point.value, 0), total);
  });
});

describe('maps', () => {
  test('the OpenStreetMap layer is served with its attribution and license', async () => {
    const response = await api(base, '/public/geo');
    assert.equal(response.status, 200);
    assert.match(response.body.metadata.attribution, /OpenStreetMap contributors/);
    assert.equal(response.body.metadata.license, 'ODbL-1.0');
    const kinds = response.body.features.map((feature: { properties: { kind: string } }) => feature.properties.kind);
    assert.ok(kinds.includes('limite'));
    assert.ok(kinds.filter((kind: string) => kind === 'camino').length > 100);
  });

  test('coordinates set in the panel reach the content pack and incident references', async () => {
    const saved = await api(base, '/admin/points/kit-la-mesa', {
      method: 'PATCH',
      token: adminToken,
      body: { latitude: 20.6511, longitude: -103.5586 },
    });
    assert.equal(saved.status, 200);
    assert.equal(saved.body.point.latitude, 20.6511);

    const pack = (await api(base, '/public/content-pack')).body;
    assert.ok(pack.geo?.features?.length > 0);
    const kit = pack.points.find((point: { id: string }) => point.id === 'kit-la-mesa');
    assert.deepEqual([kit.latitude, kit.longitude], [20.6511, -103.5586]);
    const unplaced = pack.points.find((point: { id: string }) => point.id === 'senal-m07');
    assert.equal(unplaced.latitude, null);

    const created = await api(base, '/incidents', {
      token: adminToken,
      body: { title: 'Reporte junto al kit', category: 'lesion', priority: 'alta', pointId: 'kit-la-mesa' },
    });
    assert.equal(created.body.incident.reference.latitude, 20.6511);
    assert.equal(created.body.incident.reference.longitude, -103.5586);
  });

  test('half-filled or out-of-area coordinates are refused', async () => {
    const halfFilled = await api(base, '/admin/points/senal-m12', {
      method: 'PATCH',
      token: adminToken,
      body: { latitude: 20.66 },
    });
    assert.equal(halfFilled.status, 400);
    // Typical typo: the longitude sign is missing.
    const wrongSign = await api(base, '/admin/points/senal-m12', {
      method: 'PATCH',
      token: adminToken,
      body: { latitude: 20.66, longitude: 103.56 },
    });
    assert.equal(wrongSign.status, 400);
    const cleared = await api(base, '/admin/points/kit-la-mesa', {
      method: 'PATCH',
      token: adminToken,
      body: { latitude: null, longitude: null },
    });
    assert.equal(cleared.status, 200);
    assert.equal(cleared.body.point.latitude, null);
  });
});

describe('map management and visitor updates', () => {
  const place = (overrides: Record<string, unknown>) => ({
    category: 'lugar',
    summary: 'Prueba automatizada',
    latitude: 20.655,
    longitude: -103.565,
    status: 'borrador',
    ...overrides,
  });

  test('aid points, risk zones and geographic references can be added and published', async () => {
    const zone = await api(base, '/admin/points', {
      token: adminToken,
      body: place({ name: 'Zona de riesgo de prueba', kind: 'riesgo', status: 'publicado' }),
    });
    assert.equal(zone.status, 201);
    assert.equal(zone.body.point.kind, 'riesgo');
    assert.ok(zone.body.release.version);
    const pack = (await api(base, '/public/content-pack')).body;
    const inPack = pack.points.find((point: { id: string }) => point.id === zone.body.point.id);
    assert.equal(inPack.kind, 'riesgo');
    assert.deepEqual([inPack.latitude, inPack.longitude], [20.655, -103.565]);

    for (const kind of ['auxilio', 'referencia', 'acceso', 'mirador']) {
      const created = await api(base, '/admin/points', { token: adminToken, body: place({ name: `Lugar ${kind} de prueba`, kind }) });
      assert.equal(created.status, 201, created.text);
    }
    // A sign is a point of the "Señales" layer, never a place.
    const wrongLayer = await api(base, '/admin/points', { token: adminToken, body: place({ name: 'Señal mal ubicada', kind: 'senal' }) });
    assert.equal(wrongLayer.status, 400);
  });

  test('points can be deleted; points and trails mentioned by incidents can only be retired', async () => {
    const kit = await api(base, '/admin/points', {
      token: adminToken,
      body: place({ name: 'Kit de prueba para borrar', kind: 'kit', kit: { contents: 'Vendas y gasas' } }),
    });
    assert.equal(kit.status, 201);
    const id = kit.body.point.id as string;
    assert.equal(await count('SELECT COUNT(*) AS total FROM kits WHERE point_id = ?', [id]), 1);

    const removed = await api(base, `/admin/points/${id}`, { method: 'DELETE', token: adminToken });
    assert.equal(removed.status, 200);
    assert.equal(removed.body.deleted, id);
    assert.equal(await count('SELECT COUNT(*) AS total FROM points_of_interest WHERE id = ?', [id]), 0);
    assert.equal(await count('SELECT COUNT(*) AS total FROM kits WHERE point_id = ?', [id]), 0);
    assert.equal((await api(base, `/admin/points/${id}`, { method: 'DELETE', token: adminToken })).status, 404);

    const pointInUse = await api(base, '/admin/points/senal-m03', { method: 'DELETE', token: adminToken });
    assert.equal(pointInUse.status, 409);
    assert.equal(pointInUse.body.error.code, 'POINT_IN_USE');
    const trailInUse = await api(base, '/admin/trails/ruta-la-mesa', { method: 'DELETE', token: adminToken });
    assert.equal(trailInUse.status, 409);
    assert.equal(trailInUse.body.error.code, 'TRAIL_IN_USE');

    const trail = await api(base, '/admin/trails', { token: adminToken, body: { name: 'Ruta de prueba para borrar' } });
    assert.equal(trail.status, 201);
    assert.equal((await api(base, `/admin/trails/${trail.body.trail.id}`, { method: 'DELETE', token: adminToken })).status, 200);
    // Only an administrator can delete.
    assert.equal((await api(base, '/admin/points/senal-m07', { method: 'DELETE', token: alfaToken })).status, 403);
  });

  test('publishing changes the version and its date; drafts and repeated checks do not', async () => {
    const before = (await api(base, '/public/content-pack/version')).body;
    assert.ok(before.publishedAt, 'the version has a publication date');
    const again = (await api(base, '/public/content-pack/version')).body;
    assert.deepEqual([again.version, again.publishedAt], [before.version, before.publishedAt]);

    const draft = await api(base, '/admin/points', { token: adminToken, body: place({ name: 'Punto de auxilio de prueba', kind: 'auxilio' }) });
    const trailDraft = await api(base, '/admin/trails', { token: adminToken, body: { name: 'Ruta borrador de prueba' } });
    const afterDraft = (await api(base, '/public/content-pack/version')).body;
    assert.deepEqual([afterDraft.version, afterDraft.publishedAt], [before.version, before.publishedAt]);

    const published = await api(base, '/admin/catalog/publish', {
      token: adminToken,
      body: { points: [draft.body.point.id], trails: [trailDraft.body.trail.id] },
    });
    assert.equal(published.status, 200, published.text);
    assert.equal(published.body.published.length, 2);
    const after = (await api(base, '/public/content-pack/version')).body;
    assert.notEqual(after.version, before.version);
    assert.ok(new Date(after.publishedAt).getTime() >= new Date(before.publishedAt).getTime());
    assert.deepEqual(published.body.release, { version: after.version, publishedAt: after.publishedAt });

    const pack = (await api(base, '/public/content-pack')).body;
    assert.equal(pack.publishedAt, after.publishedAt);
    assert.ok(pack.points.some((point: { id: string }) => point.id === draft.body.point.id));
    assert.ok(pack.trails.some((trail: { id: string }) => trail.id === trailDraft.body.trail.id));
    const catalog = (await api(base, '/admin/catalog', { token: adminToken })).body;
    assert.equal(catalog.release.version, after.version);

    // Already published: nothing to do, the version stays.
    const repeated = await api(base, '/admin/catalog/publish', { token: adminToken, body: { points: [draft.body.point.id] } });
    assert.equal(repeated.body.published.length, 0);
    assert.equal(repeated.body.release.version, after.version);
    assert.equal((await api(base, '/admin/catalog/publish', { token: adminToken, body: {} })).status, 400);
  });
});
