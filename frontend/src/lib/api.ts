import "server-only";

import type { ListingResponse, ListingSummary, Provider } from "@/lib/types";

const apiOrigin = process.env.API_ORIGIN ?? "http://127.0.0.1:4000";

export class ServerApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

/**
 * Central server transport. Public reads use a short revalidation window so
 * multiple components never create duplicate backend-query implementations.
 */
export async function serverApi<T>(path: string, revalidate = 60): Promise<T> {
  const response = await fetch(`${apiOrigin}${path}`, {
    next: { revalidate },
    headers: { accept: "application/json" },
  });

  if (!response.ok) {
    throw new ServerApiError(
      response.status,
      `API request failed with status ${response.status}`,
    );
  }

  return response.json() as Promise<T>;
}

export async function getListings(
  query = "",
): Promise<{ items: ListingSummary[]; total: number }> {
  return serverApi(`/api/listings${query}`);
}

export async function getListing(id: string): Promise<ListingResponse> {
  return serverApi(`/api/listings/${encodeURIComponent(id)}`);
}

export async function getProviders(
  query = "",
): Promise<{ items: Provider[]; total: number }> {
  return serverApi(`/api/providers${query}`);
}
