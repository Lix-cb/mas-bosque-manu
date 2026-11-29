/**
 * SOS outbox.
 *
 * - The request is saved on the phone before any network attempt.
 * - It keeps the same id on every retry; the server stores that id as unique, so a
 *   retry after a lost response returns the existing folio instead of a duplicate.
 * - It only counts as delivered when the server answers with a folio. A timeout
 *   leaves it "sin confirmar": it may or may not have arrived.
 * - The GPS position stays on the phone only while it may still need to be sent;
 *   it is erased from the stored record once the server confirms the folio.
 *
 * This file has no imports on purpose: it runs the same in React Native and in the
 * Node tests of apps/api (test/visitor-outbox.test.ts).
 */

export type IncidentStatus = 'nueva' | 'recibido' | 'despachado' | 'en_sitio' | 'evacuado' | 'cerrado';

/** What the server tells the visitor about their own request. */
export type ServerReport = {
  clientRequestId: string;
  folio: string;
  status: IncidentStatus;
  isTest: boolean;
  receivedAt: string;
  acceptedAt: string | null;
  closedAt: string | null;
  assigneeLabel: string | null;
  timeline: { status: IncidentStatus; at: string }[];
  updatedAt: string;
};

export type SosLocation = {
  latitude: number;
  longitude: number;
  accuracyM: number | null;
  capturedAt: string | null;
  source: 'gps' | 'ultima_conocida';
};

export type SosReference = {
  type: 'trail' | 'point';
  id: string;
  name: string;
  isManual: boolean;
};

export type DeliveryState =
  /** Saved on the phone; the server has not confirmed it. */
  | 'pendiente'
  /** The last attempt timed out: it may or may not have reached the server. */
  | 'sin_confirmar'
  /** The server answered with a folio. */
  | 'recibida'
  /** The server refused the data; retrying the same data will not help. */
  | 'rechazada';

export type FailureKind = 'timeout' | 'unreachable' | 'server' | 'rejected';

export type OutboxRecord = {
  clientRequestId: string;
  /** Private credential: only this phone can read the request status. */
  reportSecret: string;
  /** Time the visitor confirmed the SOS, from the phone clock. Never changes. */
  createdAt: string;
  description: string | null;
  reference: SosReference | null;
  /** Cleared once the server confirmed the request: the phone does not need it after that. */
  location: SosLocation | null;
  delivery: DeliveryState;
  attempts: number;
  lastAttemptAt: string | null;
  lastFailure: { kind: FailureKind; message: string } | null;
  deliveredAt: string | null;
  report: ServerReport | null;
  /** Last time the status was read from the server. */
  reportCheckedAt: string | null;
};

export type SosPayload = {
  clientRequestId: string;
  reportSecret: string;
  createdAt: string;
  description: string | null;
  reference: SosReference | null;
  location: SosLocation | null;
  appVersion: string;
};

export class TransportError extends Error {
  readonly kind: FailureKind;
  readonly status: number | null;

  constructor(kind: FailureKind, message: string, status: number | null = null) {
    super(message);
    this.name = 'TransportError';
    this.kind = kind;
    this.status = status;
  }
}

/** How the outbox reaches the server. The app uses fetch; tests can simulate failures. */
export type Transport = {
  send(payload: SosPayload): Promise<ServerReport>;
  status(clientRequestId: string, reportSecret: string): Promise<ServerReport>;
};

export type KeyValueStore = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
};

export type HttpTransportOptions = {
  /** Read on every call, so a server address changed in settings applies at once. */
  baseUrl: () => string;
  timeoutMs?: number;
  fetchFn?: typeof fetch;
};

/** Transport over HTTP to the project API (local Wi-Fi in the field test). */
export function createHttpTransport(options: HttpTransportOptions): Transport {
  const timeoutMs = options.timeoutMs ?? 10_000;
  const fetchFn = options.fetchFn ?? fetch;

  type ErrorBody = { error?: { message?: string } } | null;

  async function call(
    path: string,
    init: { method?: string; headers?: Record<string, string>; body?: string },
  ): Promise<unknown> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      let response: Awaited<ReturnType<typeof fetch>>;
      try {
        response = await fetchFn(`${options.baseUrl()}/api/v1${path}`, { ...init, signal: controller.signal });
      } catch (error) {
        const timedOut = controller.signal.aborted || (error instanceof Error && error.name === 'AbortError');
        throw new TransportError(
          timedOut ? 'timeout' : 'unreachable',
          timedOut ? 'El servidor no respondió a tiempo.' : 'No se pudo conectar con el servidor.',
        );
      }
      let body: ErrorBody = null;
      try {
        body = (await response.json()) as ErrorBody;
      } catch {
        body = null;
      }
      if (response.ok) return body;
      const message = body?.error?.message ?? `El servidor respondió con el código ${response.status}.`;
      // Invalid data or a conflicting id will fail the same way on every retry.
      const kind: FailureKind = [400, 409, 413, 422].includes(response.status) ? 'rejected' : 'server';
      throw new TransportError(kind, message, response.status);
    } catch (error) {
      if (error instanceof TransportError) throw error;
      // The body stopped arriving midway.
      throw new TransportError(controller.signal.aborted ? 'timeout' : 'unreachable', 'La respuesta del servidor se interrumpió.');
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    async send(payload) {
      const body = (await call('/public/sos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })) as { report: ServerReport };
      return body.report;
    },
    async status(clientRequestId, reportSecret) {
      return (await call(`/public/sos/${encodeURIComponent(clientRequestId)}`, {
        headers: { 'X-Report-Secret': reportSecret },
      })) as ServerReport;
    },
  };
}

export type NewSos = {
  description: string | null;
  reference: SosReference | null;
  location: SosLocation | null;
};

export const APP_VERSION = 'visitante-1.1.0';

export function createRecord(
  input: NewSos,
  ids: { clientRequestId: string; reportSecret: string },
  now: Date = new Date(),
): OutboxRecord {
  return {
    clientRequestId: ids.clientRequestId,
    reportSecret: ids.reportSecret,
    createdAt: now.toISOString(),
    description: input.description && input.description.trim() ? input.description.trim().slice(0, 500) : null,
    reference: input.reference,
    location: input.location,
    delivery: 'pendiente',
    attempts: 0,
    lastAttemptAt: null,
    lastFailure: null,
    deliveredAt: null,
    report: null,
    reportCheckedAt: null,
  };
}

export function toPayload(record: OutboxRecord): SosPayload {
  return {
    clientRequestId: record.clientRequestId,
    reportSecret: record.reportSecret,
    createdAt: record.createdAt,
    description: record.description,
    reference: record.reference,
    location: record.location,
    appVersion: APP_VERSION,
  };
}

export function needsDelivery(record: OutboxRecord): boolean {
  return record.delivery === 'pendiente' || record.delivery === 'sin_confirmar';
}

/** Still relevant to the visitor: not delivered yet, or delivered and not closed. */
export function isOpen(record: OutboxRecord): boolean {
  if (record.delivery === 'rechazada') return false;
  if (record.delivery !== 'recibida') return true;
  return record.report?.status !== 'cerrado';
}

function classify(error: unknown): { kind: FailureKind; message: string } {
  if (error instanceof TransportError) return { kind: error.kind, message: error.message };
  return { kind: 'unreachable', message: error instanceof Error ? error.message : 'Error de red desconocido' };
}

/** One delivery attempt. Never throws: the outcome is written into the record. */
export async function attemptDelivery(
  record: OutboxRecord,
  transport: Transport,
  now: () => Date = () => new Date(),
): Promise<OutboxRecord> {
  if (!needsDelivery(record)) return record;
  const attemptedAt = now().toISOString();
  try {
    const report = await transport.send(toPayload(record));
    const confirmedAt = now().toISOString();
    return {
      ...record,
      location: null,
      delivery: 'recibida',
      attempts: record.attempts + 1,
      lastAttemptAt: attemptedAt,
      lastFailure: null,
      deliveredAt: confirmedAt,
      report,
      reportCheckedAt: confirmedAt,
    };
  } catch (error) {
    const failure = classify(error);
    return {
      ...record,
      delivery: failure.kind === 'rejected' ? 'rechazada' : failure.kind === 'timeout' ? 'sin_confirmar' : 'pendiente',
      attempts: record.attempts + 1,
      lastAttemptAt: attemptedAt,
      lastFailure: failure,
    };
  }
}

function isRecord(value: unknown): value is OutboxRecord {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Partial<OutboxRecord>;
  return (
    typeof candidate.clientRequestId === 'string' &&
    typeof candidate.reportSecret === 'string' &&
    typeof candidate.createdAt === 'string' &&
    typeof candidate.delivery === 'string'
  );
}

export const OUTBOX_KEY = 'mbm.visitante.outbox.v1';

/**
 * Persistent list of this phone's SOS requests, newest first. Every change is
 * written to the store before listeners are notified.
 */
export class SosOutbox {
  private records: OutboxRecord[] = [];
  private readonly store: KeyValueStore;
  private readonly transport: Transport;
  private readonly key: string;
  private readonly inFlight = new Map<string, Promise<OutboxRecord>>();
  private readonly listeners = new Set<(records: OutboxRecord[]) => void>();

  constructor(store: KeyValueStore, transport: Transport, key: string = OUTBOX_KEY) {
    this.store = store;
    this.transport = transport;
    this.key = key;
  }

  async load(): Promise<OutboxRecord[]> {
    const raw = await this.store.getItem(this.key);
    let parsed: unknown = [];
    try {
      parsed = raw ? JSON.parse(raw) : [];
    } catch {
      parsed = [];
    }
    this.records = Array.isArray(parsed) ? parsed.filter(isRecord) : [];
    this.emit();
    return this.list();
  }

  list(): OutboxRecord[] {
    return [...this.records];
  }

  get(clientRequestId: string): OutboxRecord | undefined {
    return this.records.find((record) => record.clientRequestId === clientRequestId);
  }

  subscribe(listener: (records: OutboxRecord[]) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Saves a new request on the phone. Delivery is a separate step. */
  async add(input: NewSos, ids: { clientRequestId: string; reportSecret: string }, now = new Date()): Promise<OutboxRecord> {
    const record = createRecord(input, ids, now);
    this.records = [record, ...this.records];
    await this.persist();
    return record;
  }

  /** Attaches a GPS fix that arrived after the request was saved, if it was not delivered yet. */
  async attachLocation(clientRequestId: string, location: SosLocation): Promise<void> {
    const record = this.get(clientRequestId);
    // Skipped while an attempt is running, so the record always matches what was sent.
    if (!record || record.delivery === 'recibida' || record.location || this.inFlight.has(clientRequestId)) return;
    await this.replace({ ...record, location });
  }

  /** Tries to deliver one request. Concurrent calls for the same id share one attempt. */
  deliver(clientRequestId: string): Promise<OutboxRecord | undefined> {
    const running = this.inFlight.get(clientRequestId);
    if (running) return running;
    const record = this.get(clientRequestId);
    if (!record || !needsDelivery(record)) return Promise.resolve(record);

    const attempt = (async () => {
      const updated = await attemptDelivery(record, this.transport);
      await this.replace(updated);
      return updated;
    })().finally(() => this.inFlight.delete(clientRequestId));
    this.inFlight.set(clientRequestId, attempt);
    return attempt;
  }

  /** Delivers every pending request, oldest first. */
  async flush(): Promise<OutboxRecord[]> {
    const pending = this.records.filter(needsDelivery).reverse();
    for (const record of pending) await this.deliver(record.clientRequestId);
    return this.list();
  }

  /** Reads the latest status of a delivered request. Keeps the last known one on failure. */
  async refresh(clientRequestId: string): Promise<OutboxRecord | undefined> {
    const record = this.get(clientRequestId);
    if (!record || record.delivery !== 'recibida') return record;
    try {
      const report = await this.transport.status(record.clientRequestId, record.reportSecret);
      const current = this.get(clientRequestId) ?? record;
      const updated = { ...current, report, reportCheckedAt: new Date().toISOString() };
      await this.replace(updated);
      return updated;
    } catch {
      return record;
    }
  }

  async refreshOpen(): Promise<void> {
    for (const record of this.records.filter((item) => item.delivery === 'recibida' && isOpen(item))) {
      await this.refresh(record.clientRequestId);
    }
  }

  /** Removes requests that no longer need anything: closed or refused. */
  async clearFinished(): Promise<void> {
    this.records = this.records.filter((record) => isOpen(record));
    await this.persist();
  }

  private async replace(updated: OutboxRecord): Promise<void> {
    this.records = this.records.map((record) =>
      record.clientRequestId === updated.clientRequestId ? updated : record,
    );
    await this.persist();
  }

  private async persist(): Promise<void> {
    await this.store.setItem(this.key, JSON.stringify(this.records));
    this.emit();
  }

  private emit(): void {
    const snapshot = this.list();
    this.listeners.forEach((listener) => listener(snapshot));
  }
}
