import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';

import { selectOne, type RowDataPacket } from '../src/db/pool.ts';
// The outbox from the visitor app has no React Native imports, so the exact code
// that runs on the phone is exercised here against the real API and database.
import {
  OUTBOX_KEY,
  SosOutbox,
  TransportError,
  createHttpTransport,
  type KeyValueStore,
  type Transport,
} from '../../visitor/src/services/sos-outbox.ts';
import { api, loginAs, rebuildTestDatabase, startServer, type TestServer } from './helpers.ts';

/** Stand-in for AsyncStorage: survives "restarts" because the same Map is reused. */
class MemoryStore implements KeyValueStore {
  readonly data = new Map<string, string>();
  async getItem(key: string) {
    return this.data.get(key) ?? null;
  }
  async setItem(key: string, value: string) {
    this.data.set(key, value);
  }
}

let server: TestServer;

const ids = () => ({
  clientRequestId: crypto.randomUUID(),
  reportSecret: Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url'),
});

async function incidentCount(clientRequestId: string): Promise<{ incidents: number; created: number }> {
  const row = await selectOne<RowDataPacket & { incidents: number; created: number }>(
    server.pool,
    `SELECT COUNT(DISTINCT i.id) AS incidents, COUNT(e.id) AS created
       FROM incidents i LEFT JOIN incident_events e ON e.incident_id = i.id AND e.event_type = 'creado'
      WHERE i.client_request_id = ?`,
    [clientRequestId],
  );
  return { incidents: Number(row?.incidents ?? 0), created: Number(row?.created ?? 0) };
}

const online = (): Transport => createHttpTransport({ baseUrl: () => server.baseUrl.replace(/\/api\/v1$/, '') });

const offline: Transport = {
  async send() {
    throw new TransportError('unreachable', 'No se pudo conectar con el servidor.');
  },
  async status() {
    throw new TransportError('unreachable', 'No se pudo conectar con el servidor.');
  },
};

/** Delivers the request for real, then drops the answer, like a connection cut mid-response. */
const losesResponses = (): Transport =>
  createHttpTransport({
    baseUrl: () => server.baseUrl.replace(/\/api\/v1$/, ''),
    fetchFn: async (input, init) => {
      const response = await fetch(input, init);
      await response.text();
      throw Object.assign(new Error('The operation was aborted'), { name: 'AbortError' });
    },
  });

before(async () => {
  await rebuildTestDatabase();
  server = await startServer();
});

after(async () => {
  await server.close();
});

describe('visitor outbox (client code) against the real API', () => {
  test('offline → app closed → reopened → reconnected: delivered exactly once', async () => {
    const store = new MemoryStore();
    const request = ids();

    // 1. No connection when the visitor confirms the SOS.
    const first = new SosOutbox(store, offline);
    await first.load();
    const saved = await first.add(
      { description: 'Sin señal en la vereda', reference: { type: 'point', id: 'senal-m03', name: 'Señal M-03', isManual: true }, location: null },
      request,
    );
    const attempt = await first.deliver(saved.clientRequestId);
    assert.equal(attempt?.delivery, 'pendiente');
    assert.equal(attempt?.lastFailure?.kind, 'unreachable');
    assert.equal((await incidentCount(request.clientRequestId)).incidents, 0);

    // 2. The app is closed and opened again: the request is still on the phone.
    const reopened = new SosOutbox(store, online());
    const records = await reopened.load();
    assert.equal(records.length, 1);
    assert.equal(records[0].clientRequestId, request.clientRequestId);
    assert.equal(records[0].createdAt, saved.createdAt);
    assert.equal(records[0].delivery, 'pendiente');

    // 3. The connection is back: the pending request is delivered.
    await reopened.flush();
    const delivered = reopened.get(request.clientRequestId);
    assert.equal(delivered?.delivery, 'recibida');
    assert.match(delivered?.report?.folio ?? '', /^MBM-\d{4,}$/);
    assert.deepEqual(await incidentCount(request.clientRequestId), { incidents: 1, created: 1 });

    // Flushing again does nothing: delivered requests are not sent twice.
    await reopened.flush();
    assert.deepEqual(await incidentCount(request.clientRequestId), { incidents: 1, created: 1 });
  });

  test('response lost after the server stored it: the retry returns the same folio', async () => {
    const store = new MemoryStore();
    const request = ids();

    const lossy = new SosOutbox(store, losesResponses());
    await lossy.load();
    await lossy.add({ description: null, reference: null, location: null }, request);
    const unconfirmed = await lossy.deliver(request.clientRequestId);
    assert.equal(unconfirmed?.delivery, 'sin_confirmar');
    assert.equal(unconfirmed?.report, null);
    // The server did store it.
    assert.deepEqual(await incidentCount(request.clientRequestId), { incidents: 1, created: 1 });

    const retry = new SosOutbox(store, online());
    await retry.load();
    await retry.flush();
    const delivered = retry.get(request.clientRequestId);
    assert.equal(delivered?.delivery, 'recibida');
    const folio = delivered?.report?.folio;
    const row = await selectOne<RowDataPacket & { folio: string }>(
      server.pool,
      'SELECT folio FROM incidents WHERE client_request_id = ?',
      [request.clientRequestId],
    );
    assert.equal(folio, row?.folio);
    assert.deepEqual(await incidentCount(request.clientRequestId), { incidents: 1, created: 1 });
  });

  test('the status shown on the phone follows the rescuer, step by step', async () => {
    const store = new MemoryStore();
    const request = ids();
    const outbox = new SosOutbox(store, online());
    await outbox.load();
    await outbox.add({ description: 'Prueba de seguimiento', reference: null, location: null }, request);
    const delivered = await outbox.deliver(request.clientRequestId);
    const folio = delivered?.report?.folio ?? '';
    assert.equal(delivered?.report?.status, 'nueva');

    const token = await loginAs(server.baseUrl, 'alfa');
    await api(server.baseUrl, `/incidents/${folio}/accept`, { token, body: { actionId: crypto.randomUUID() } });
    assert.equal((await outbox.refresh(request.clientRequestId))?.report?.status, 'recibido');
    assert.equal(outbox.get(request.clientRequestId)?.report?.assigneeLabel, 'Equipo Alfa');

    await api(server.baseUrl, `/incidents/${folio}/transition`, {
      token,
      body: { toStatus: 'despachado', actionId: crypto.randomUUID() },
    });
    assert.equal((await outbox.refresh(request.clientRequestId))?.report?.status, 'despachado');

    // If the server cannot be reached, the last confirmed status is kept.
    const cut = new SosOutbox(store, offline);
    await cut.load();
    assert.equal((await cut.refresh(request.clientRequestId))?.report?.status, 'despachado');
  });

  test('a GPS fix that arrives late is attached before delivery, and erased from the phone after', async () => {
    const store = new MemoryStore();
    const request = ids();
    const outbox = new SosOutbox(store, offline);
    await outbox.load();
    await outbox.add({ description: null, reference: null, location: null }, request);
    await outbox.attachLocation(request.clientRequestId, {
      latitude: 20.65,
      longitude: -103.56,
      accuracyM: 25,
      capturedAt: new Date().toISOString(),
      source: 'gps',
    });
    assert.equal(outbox.get(request.clientRequestId)?.location?.accuracyM, 25);

    const delivering = new SosOutbox(store, online());
    await delivering.load();
    await delivering.flush();
    const row = await selectOne<RowDataPacket & { accuracy_m: number; location_source: string }>(
      server.pool,
      'SELECT accuracy_m, location_source FROM incidents WHERE client_request_id = ?',
      [request.clientRequestId],
    );
    assert.equal(row?.accuracy_m, 25);
    assert.equal(row?.location_source, 'gps');

    // Once the folio is confirmed, the stored copy no longer holds the coordinates.
    assert.equal(delivering.get(request.clientRequestId)?.delivery, 'recibida');
    assert.equal(delivering.get(request.clientRequestId)?.location, null);
    assert.doesNotMatch((await store.getItem(OUTBOX_KEY)) ?? '', /20\.65|-103\.56/);
  });
});
