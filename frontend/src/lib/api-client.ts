import type { ApiErrorBody } from '@/types/api';

const BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000').replace(/\/$/, '');

// Nothing the API does should take this long. The ceiling is here so a hung request
// surfaces as a readable error instead of a spinner that never stops.
const REQUEST_TIMEOUT_MS = 20_000;

/**
 * A failed API call. Carries the backend's error code and per-field details so
 * forms can map server-side validation errors onto their inputs.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fieldErrors: Record<string, string>;

  constructor(status: number, body: ApiErrorBody) {
    super(body.message);
    this.name = 'ApiError';
    this.status = status;
    this.code = body.error;
    this.fieldErrors = Object.fromEntries(
      (body.details ?? [])
        .filter((detail): detail is { field: string; message: string } => Boolean(detail.field))
        .map((detail) => [detail.field, detail.message]),
    );
  }

  get isValidation(): boolean {
    return this.status === 422 || this.code === 'validation_error';
  }

  get isNotFound(): boolean {
    return this.status === 404;
  }
}

/** The request never reached the API (offline, DNS, CORS, timeout). */
export class NetworkError extends Error {
  constructor(message = 'Could not reach the server. Check your connection and try again.') {
    super(message);
    this.name = 'NetworkError';
  }
}

type QueryValue = string | number | boolean | undefined | null | (string | number)[];

export function buildQueryString(params: Record<string, QueryValue>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    if (Array.isArray(value)) {
      // Repeated keys: ?status=active&status=critical
      value.forEach((entry) => search.append(key, String(entry)));
    } else {
      search.append(key, String(value));
    }
  }
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}

interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  signal?: AbortSignal;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, headers, signal, ...rest } = options;

  // Combine the caller's signal (React Query cancellation) with a timeout.
  const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;

  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      ...rest,
      signal: combined,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
  } catch (error) {
    // A caller-initiated abort must propagate so React Query can ignore it.
    if (signal?.aborted) throw error;
    if (error instanceof DOMException && error.name === 'TimeoutError') {
      throw new NetworkError('The server took too long to respond. Please try again.');
    }
    throw new NetworkError();
  }

  if (response.status === 204) return undefined as T;

  const raw = await response.text();
  const parsed: unknown = raw ? safeJsonParse(raw) : null;

  if (!response.ok) {
    throw new ApiError(response.status, normaliseErrorBody(parsed, response.status));
  }

  return parsed as T;
}

function safeJsonParse(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function normaliseErrorBody(parsed: unknown, status: number): ApiErrorBody {
  if (
    parsed &&
    typeof parsed === 'object' &&
    'error' in parsed &&
    'message' in parsed &&
    typeof (parsed as ApiErrorBody).message === 'string'
  ) {
    const body = parsed as ApiErrorBody;
    return { error: body.error, message: body.message, details: body.details ?? [] };
  }
  return {
    error: 'http_error',
    message: `The request failed with status ${status}.`,
    details: [],
  };
}

export const apiClient = {
  get: <T>(path: string, signal?: AbortSignal) => request<T>(path, { method: 'GET', signal }),
  post: <T>(path: string, body: unknown) => request<T>(path, { method: 'POST', body }),
  put: <T>(path: string, body: unknown) => request<T>(path, { method: 'PUT', body }),
  delete: <T = void>(path: string) => request<T>(path, { method: 'DELETE' }),
};
