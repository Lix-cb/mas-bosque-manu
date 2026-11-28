/** Error with an HTTP status, a stable code for clients and a Spanish message for the UI. */
export class HttpError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const badRequest = (message: string, details?: unknown) =>
  new HttpError(400, 'VALIDATION_ERROR', message, details);

export const unauthorized = (code = 'UNAUTHORIZED', message = 'Inicia sesión para continuar.') =>
  new HttpError(401, code, message);

export const forbidden = (message = 'Tu cuenta no tiene permiso para esta acción.', code = 'FORBIDDEN') =>
  new HttpError(403, code, message);

export const notFound = (message = 'No encontramos el recurso solicitado.') =>
  new HttpError(404, 'NOT_FOUND', message);

export const conflict = (code: string, message: string, details?: unknown) =>
  new HttpError(409, code, message, details);

export const tooManyRequests = (message: string) => new HttpError(429, 'RATE_LIMITED', message);
