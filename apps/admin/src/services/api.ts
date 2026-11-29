/**
 * HTTP client for the project API. By default the API is expected on the same host
 * that serves the panel, port 4000, so opening http://<laptop-ip>:5173 from another
 * computer reaches http://<laptop-ip>:4000 without extra setup.
 */

export function apiBaseUrl(): string {
  const configured = import.meta.env.VITE_API_URL as string | undefined;
  if (configured) return configured.replace(/\/+$/, '').replace(/\/api\/v1$/, '');
  if (typeof window === 'undefined') return 'http://localhost:4000';
  return `${window.location.protocol}//${window.location.hostname}:4000`;
}

export class ApiError extends Error {
  readonly status: number | null;
  readonly code: string | null;
  readonly details: unknown;

  constructor(message: string, status: number | null = null, code: string | null = null, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }

  get isConnectionProblem(): boolean {
    return this.status === null || this.status === 503;
  }
}

export type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  token?: string | null;
  timeoutMs?: number;
};

async function send(path: string, options: RequestOptions): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), options.timeoutMs ?? 12_000);
  try {
    return await fetch(`${apiBaseUrl()}/api/v1${path}`, {
      method: options.method ?? (options.body === undefined ? 'GET' : 'POST'),
      headers: {
        ...(options.body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: controller.signal,
    });
  } catch {
    throw new ApiError(
      controller.signal.aborted
        ? 'El servidor no respondió a tiempo.'
        : `No se pudo conectar con la API (${apiBaseUrl()}). ¿Está encendida?`,
    );
  } finally {
    window.clearTimeout(timer);
  }
}

type ErrorBody = { error?: { code?: string; message?: string; details?: unknown } } | null;

async function failure(response: Response): Promise<ApiError> {
  const body = await response.json().then(
    (value: unknown) => value as ErrorBody,
    () => null,
  );
  return new ApiError(
    body?.error?.message ?? `El servidor respondió con el código ${response.status}.`,
    response.status,
    body?.error?.code ?? null,
    body?.error?.details,
  );
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const response = await send(path, options);
  if (!response.ok) throw await failure(response);
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

/** Downloads a file produced by the API (CSV export) with the session token. */
export async function apiDownload(path: string, token: string | null, fallbackName: string): Promise<string> {
  const response = await send(path, { token });
  if (!response.ok) throw await failure(response);
  const blob = await response.blob();
  const disposition = response.headers.get('content-disposition') ?? '';
  const filename = /filename="([^"]+)"/.exec(disposition)?.[1] ?? fallbackName;
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return filename;
}

/**
 * Version 4 UUID for idempotent actions. crypto.randomUUID only exists on HTTPS or
 * localhost, and the panel is also opened as http://<laptop-ip>:5173, so the id is
 * built from getRandomValues, which works everywhere.
 */
export function newActionId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
