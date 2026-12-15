import type { ApiErrorBody } from "@/lib/types";

export class BrowserApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly body: ApiErrorBody,
  ) {
    super(body.message ?? "The request could not be completed.");
  }
}

export async function browserApi<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const response = await fetch(path, {
    ...init,
    credentials: "include",
    headers: {
      accept: "application/json",
      ...(init?.body ? { "content-type": "application/json" } : {}),
      ...init?.headers,
    },
  });

  const body = (await response.json().catch(() => ({}))) as T & ApiErrorBody;
  if (!response.ok) throw new BrowserApiError(response.status, body);
  return body;
}

export function postJson<T>(path: string, body?: unknown): Promise<T> {
  return browserApi(path, {
    method: "POST",
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}
