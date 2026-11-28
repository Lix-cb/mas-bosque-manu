import { serverAddress } from '@/services/server';

/**
 * HTTP client for the project API. Errors are classified so the screens can tell
 * "no connection" (the change may not have arrived) from "the server said no".
 */

export type ApiErrorKind = 'timeout' | 'unreachable' | 'http';

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status: number | null;
  readonly code: string | null;
  readonly details: unknown;

  constructor(kind: ApiErrorKind, message: string, status: number | null = null, code: string | null = null, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.kind = kind;
    this.status = status;
    this.code = code;
    this.details = details;
  }

  /** True when the server never confirmed the request (it may still have arrived). */
  get isConnectionProblem(): boolean {
    return this.kind !== 'http' || this.status === 503 || (this.status !== null && this.status >= 500);
  }
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT';
  body?: unknown;
  token?: string | null;
  timeoutMs?: number;
};

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 10_000);
  try {
    let response: Awaited<ReturnType<typeof fetch>>;
    try {
      response = await fetch(`${serverAddress.current}/api/v1${path}`, {
        method: options.method ?? (options.body === undefined ? 'GET' : 'POST'),
        headers: {
          ...(options.body === undefined ? {} : { 'Content-Type': 'application/json' }),
          ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
        },
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
        signal: controller.signal,
      });
    } catch (error) {
      const timedOut = controller.signal.aborted || (error instanceof Error && error.name === 'AbortError');
      throw new ApiError(
        timedOut ? 'timeout' : 'unreachable',
        timedOut ? 'El servidor no respondió a tiempo.' : 'No se pudo conectar con el servidor.',
      );
    }

    if (response.status === 204) return undefined as T;
    let body: unknown = null;
    try {
      body = await response.json();
    } catch {
      body = null;
    }
    if (response.ok) return body as T;

    const error = (body as { error?: { code?: string; message?: string; details?: unknown } } | null)?.error;
    throw new ApiError(
      'http',
      error?.message ?? `El servidor respondió con el código ${response.status}.`,
      response.status,
      error?.code ?? null,
      error?.details,
    );
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(controller.signal.aborted ? 'timeout' : 'unreachable', 'La respuesta del servidor se interrumpió.');
  } finally {
    clearTimeout(timer);
  }
}

export type HealthResult =
  | { state: 'disponible'; latencyMs: number; checkedAt: string }
  | { state: 'sin_base_de_datos' | 'sin_conexion'; detail: string; checkedAt: string };

export async function checkServer(): Promise<HealthResult> {
  const started = Date.now();
  const checkedAt = new Date().toISOString();
  try {
    const health = await apiRequest<{ ready: boolean; error: string | null }>('/health', { timeoutMs: 4000 });
    if (health.ready) return { state: 'disponible', latencyMs: Date.now() - started, checkedAt };
    return { state: 'sin_base_de_datos', detail: health.error ?? 'La API no puede consultar la base de datos.', checkedAt };
  } catch (error) {
    return { state: 'sin_conexion', detail: error instanceof Error ? error.message : 'Sin conexión.', checkedAt };
  }
}
