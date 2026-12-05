import type { AuthApiErrorResponse } from '../types/auth';

const DEFAULT_API_BASE_URL = 'http://localhost:3001';

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL?.trim() || DEFAULT_API_BASE_URL
).replace(/\/+$/, '');

export class ApiError extends Error {
  public readonly status: number;
  public readonly body: AuthApiErrorResponse;

  constructor(
    status: number,
    body: AuthApiErrorResponse
  ) {
    super(body.message);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
  }
}

export class ApiConnectionError extends Error {
  public readonly cause?: unknown;

  constructor(message: string, cause?: unknown) {
    super(message);
    this.name = 'ApiConnectionError';
    this.cause = cause;
  }
}

interface ApiRequestOptions {
  method?: 'GET' | 'POST';
  body?: unknown;
  token?: string;
  signal?: AbortSignal;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function toApiErrorBody(value: unknown, status: number): AuthApiErrorResponse {
  if (!isRecord(value)) {
    return { message: `La solicitud falló (HTTP ${status}).` };
  }

  const message = typeof value.message === 'string'
    ? value.message
    : `La solicitud falló (HTTP ${status}).`;

  const body: AuthApiErrorResponse = { message };
  if (isRecord(value.errors)) {
    const errors: NonNullable<AuthApiErrorResponse['errors']> = {};
    for (const field of ['username', 'email', 'password'] as const) {
      const messages = value.errors[field];
      if (Array.isArray(messages) && messages.every((item) => typeof item === 'string')) {
        errors[field] = messages;
      }
    }
    if (Object.keys(errors).length > 0) {
      body.errors = errors;
    }
  }

  return body;
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const headers = new Headers({ Accept: 'application/json' });
  if (options.body !== undefined) {
    headers.set('Content-Type', 'application/json');
  }
  if (options.token) {
    headers.set('Authorization', `Bearer ${options.token}`);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: options.signal,
    });
  } catch (error) {
    if (error instanceof TypeError) {
      throw new ApiConnectionError(
        'No se pudo conectar con el servidor. Verifica que esté disponible.',
        error
      );
    }
    throw error;
  }

  const responseText = await response.text();
  let responseBody: unknown;
  if (responseText) {
    try {
      responseBody = JSON.parse(responseText) as unknown;
    } catch {
      if (response.ok) {
        throw new Error('El servidor devolvió una respuesta JSON inválida.');
      }
    }
  }

  if (!response.ok) {
    throw new ApiError(
      response.status,
      toApiErrorBody(responseBody, response.status)
    );
  }

  if (responseBody === undefined) {
    throw new Error('El servidor no devolvió el cuerpo JSON esperado.');
  }

  return responseBody as T;
}
