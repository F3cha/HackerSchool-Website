import { readSession } from "../auth/session";

/** Error from the backend, carrying its RFC 9457 problem detail when there is one. */
export class ApiError extends Error {
  readonly status: number;
  /** Seconds to wait, from the Retry-After header of a 429 */
  readonly retryAfter: number | null;

  constructor(status: number, message: string, retryAfter: number | null = null) {
    super(message);
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

let onUnauthorized: (() => void) | null = null;

/** Called when a request made with a token gets 401: the token expired or is no longer valid. */
export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler;
}

type Method = "GET" | "POST" | "PUT" | "DELETE";

// Same origin: in development Vite proxies /api and /files to the backend (vite.config.ts)
export async function apiRequest<T>(method: Method, path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  return send<T>(method, path, body === undefined ? undefined : JSON.stringify(body), signal);
}

/** Uploads one file as multipart form data, under the form field the endpoint expects (e.g. "photo"). */
export function apiUpload<T>(method: "PUT" | "POST", path: string, field: string, file: File): Promise<T> {
  const form = new FormData();
  form.append(field, file);
  return send<T>(method, path, form);
}

async function send<T>(method: Method, path: string, body: string | FormData | undefined, signal?: AbortSignal): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  // FormData sets its own Content-Type, with the multipart boundary
  if (typeof body === "string") headers["Content-Type"] = "application/json";
  // Read fresh on every request, never cached: see auth/session.ts
  const sentToken = readSession()?.token ?? null;
  if (sentToken) headers.Authorization = `Bearer ${sentToken}`;

  const response = await fetch(path, { method, headers, body, signal });

  if (!response.ok) {
    // Only a 401 on a request that carried a token means the session is gone (login's own 401 is a wrong password)
    if (response.status === 401 && sentToken) onUnauthorized?.();
    const problem = await response.json().catch(() => null);
    const retryAfter = Number(response.headers.get("Retry-After"));
    throw new ApiError(response.status, problem?.detail ?? response.statusText, Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : null);
  }
  // 202/204 have no body
  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

export function apiGet<T>(path: string, signal?: AbortSignal): Promise<T> {
  return apiRequest<T>("GET", path, undefined, signal);
}

export function apiPost<T>(path: string, body?: unknown): Promise<T> {
  return apiRequest<T>("POST", path, body);
}
