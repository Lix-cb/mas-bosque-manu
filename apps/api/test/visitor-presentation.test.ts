import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

import type { IncidentStatus, OutboxRecord, ServerReport } from '../../visitor/src/services/sos-outbox.ts';

// The visitor's status screens (V08–V10) show what presentReport() returns. The app imports
// with the "@/..." alias, mapped here to its src folder, so the exact code from the phone
// runs. The checks look at the structure (which steps are done, the badge tone), not at
// the wording, so a visual or copy refinement keeps passing while a false confirmation
// does not.
const VISITOR_SRC = fileURLToPath(new URL('../../visitor/src/', import.meta.url));
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('@/')) {
      return nextResolve(pathToFileURL(path.join(VISITOR_SRC, `${specifier.slice(2)}.ts`)).href, context);
    }
    return nextResolve(specifier, context);
  },
});

type Row = { state: 'done' | 'pending'; detail: string };
type ReportView = {
  title: string;
  badgeLabel: string;
  badgeTone: 'warning' | 'success' | 'danger' | 'info';
  cycle: { device: Row; server: Row; rescuer: Row };
  notice: { tone: 'warning' | 'success' | 'danger' | 'info'; text: string };
};
// A computed specifier keeps TypeScript from type-checking the app file with the API's
// settings (it does not know the "@/..." alias).
const presentationUrl = new URL('../../visitor/src/data/report-presentation.ts', import.meta.url).href;
const { presentReport } = (await import(presentationUrl)) as { presentReport: (record: OutboxRecord) => ReportView };

const CREATED = '2026-11-27T18:00:00.000Z';

function record(overrides: Partial<OutboxRecord>): OutboxRecord {
  return {
    clientRequestId: '3f2b9c1e-5a7d-4e21-9b0c-1d2e3f4a5b6c',
    reportSecret: 'a'.repeat(43),
    createdAt: CREATED,
    description: null,
    reference: null,
    location: null,
    delivery: 'pendiente',
    attempts: 0,
    lastAttemptAt: null,
    lastFailure: null,
    deliveredAt: null,
    report: null,
    reportCheckedAt: null,
    ...overrides,
  };
}

function report(status: IncidentStatus): ServerReport {
  const accepted = status !== 'nueva';
  return {
    clientRequestId: '3f2b9c1e-5a7d-4e21-9b0c-1d2e3f4a5b6c',
    folio: 'MBM-0300',
    status,
    isTest: true,
    receivedAt: '2026-11-27T18:00:05.000Z',
    acceptedAt: accepted ? '2026-11-27T18:01:00.000Z' : null,
    closedAt: status === 'cerrado' ? '2026-11-27T18:30:00.000Z' : null,
    assigneeLabel: accepted ? 'Equipo Alfa' : null,
    timeline: [{ status, at: '2026-11-27T18:01:00.000Z' }],
    updatedAt: '2026-11-27T18:01:00.000Z',
  };
}

const notDelivered: [string, OutboxRecord][] = [
  ['saved, not sent yet', record({})],
  [
    'server unreachable',
    record({
      attempts: 2,
      lastAttemptAt: CREATED,
      lastFailure: { kind: 'unreachable', message: 'No se pudo conectar' },
    }),
  ],
  [
    'timed out (may or may not have arrived)',
    record({ delivery: 'sin_confirmar', attempts: 1, lastAttemptAt: CREATED, lastFailure: { kind: 'timeout', message: 'Sin respuesta' } }),
  ],
  [
    'rejected by the server',
    record({ delivery: 'rechazada', attempts: 1, lastAttemptAt: CREATED, lastFailure: { kind: 'rejected', message: 'Datos no válidos' } }),
  ],
];

for (const [name, entry] of notDelivered) {
  test(`no confirmation is shown for a request that is ${name}`, () => {
    const view = presentReport(entry);
    assert.equal(view.cycle.device.state, 'done', 'it is saved on the phone');
    assert.equal(view.cycle.server.state, 'pending', 'the server step must not look done');
    assert.equal(view.cycle.rescuer.state, 'pending', 'no rescuer step without a server report');
    assert.notEqual(view.badgeTone, 'success');
    assert.notEqual(view.notice.tone, 'success');
    assert.doesNotMatch(`${view.title} ${view.badgeLabel}`, /confirmad|recibid|aceptad|en camino|en sitio/i);
  });
}

test('a request with a folio shows the server step done, but no rescuer until one accepts', () => {
  const view = presentReport(record({ delivery: 'recibida', attempts: 1, deliveredAt: CREATED, report: report('nueva') }));
  assert.equal(view.cycle.server.state, 'done');
  assert.match(view.cycle.server.detail, /MBM-0300/);
  assert.equal(view.cycle.rescuer.state, 'pending');
  assert.notEqual(view.notice.tone, 'success', 'received is not the same as attended');
  assert.match(view.badgeLabel, /prueba/i, 'test incidents say so');
});

test('the rescuer step is done only after the server reports an acceptance', () => {
  for (const status of ['recibido', 'despachado', 'en_sitio', 'evacuado', 'cerrado'] as const) {
    const view = presentReport(record({ delivery: 'recibida', attempts: 1, deliveredAt: CREATED, report: report(status) }));
    assert.equal(view.cycle.server.state, 'done', status);
    assert.equal(view.cycle.rescuer.state, 'done', status);
    assert.equal(view.badgeTone, 'success', status);
  }
});
