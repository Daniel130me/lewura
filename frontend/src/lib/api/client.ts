import type { ApiErrorPayload, ApiSession } from "./types";

const SESSION_KEY = "lw_session";

export class ApiError extends Error {
  status: number;
  code: string | null;
  details: unknown;

  constructor(message: string, status: number, code: string | null = null, details: unknown = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function readSession(): ApiSession | null {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as ApiSession) : null;
  } catch {
    return null;
  }
}

export function saveSession(session: ApiSession): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function clearSession(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(SESSION_KEY);
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  const isFormData = typeof FormData !== "undefined" && init.body instanceof FormData;

  if (init.body && !isFormData && !headers.has("content-type")) {
    headers.set("content-type", "application/json");
  }

  const session = readSession();
  if (session?.access_token && !headers.has("authorization")) {
    headers.set("authorization", "Bearer " + session.access_token);
  }

  const response = await fetch(path, {
    ...init,
    headers,
    credentials: "include",
    cache: "no-store",
  });

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    const error = (payload || {}) as ApiErrorPayload;
    throw new ApiError(
      error.message || error.msg || error.error || "Something went wrong. Please try again.",
      response.status,
      error.code || error.error_code || null,
      error.details ?? null,
    );
  }

  return payload as T;
}

export function jsonBody(method: string, value?: unknown): RequestInit {
  return {
    method,
    headers: { "content-type": "application/json" },
    ...(value === undefined ? {} : { body: JSON.stringify(value) }),
  };
}
