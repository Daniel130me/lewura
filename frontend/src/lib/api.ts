/**
 * Thin API client. All requests go through the Next.js rewrite proxy
 * (/api/* -> Express backend), so cookies stay same-origin and no CORS
 * configuration is needed. The backend is the single source of truth for
 * prices — the frontend only renders what the API returns.
 */

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

export async function api<T = unknown>(
  path: string,
  options: { method?: string; body?: unknown } = {},
): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method: options.method ?? 'GET',
    headers: { 'content-type': 'application/json' },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });

  let json: Record<string, unknown> | null = null;
  try {
    json = (await res.json()) as Record<string, unknown>;
  } catch {
    /* empty body */
  }

  if (!res.ok) {
    throw new ApiError(
      res.status,
      (json?.error as string) ?? 'ERROR',
      (json?.message as string) ?? 'Something went wrong',
      (json?.details ?? json?.issues) as unknown,
    );
  }
  return json as T;
}
