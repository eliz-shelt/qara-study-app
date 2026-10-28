import { QueryClient } from "@tanstack/react-query";

const MAX_NETWORK_RETRIES = 2;
const POSTGRES_INSUFFICIENT_PRIVILEGE = "42501";

/**
 * Fields read from a Supabase, PostgREST, or fetch error. Other fields are ignored.
 */
type QueryErrorFields = {
  readonly code?: unknown;
  readonly status?: unknown;
};

/**
 * Decides whether TanStack Query retries a failed query. Permission and other
 * client errors fail at once. Network and server errors retry up to twice.
 */
export function shouldRetryQuery(
  failureCount: number,
  error: unknown,
): boolean {
  if (isClientError(error)) {
    return false;
  }
  return failureCount < MAX_NETWORK_RETRIES;
}

/**
 * True when the previous user left or was replaced, so cached data must go.
 */
export function shouldClearQueryCache(
  previousUserId: string | null,
  nextUserId: string | null,
): boolean {
  return previousUserId !== null && previousUserId !== nextUserId;
}

/**
 * Creates the app's query client with the shared retry policy.
 */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: { queries: { retry: shouldRetryQuery } },
  });
}

/**
 * True for Postgres `42501`, PostgREST `PGRST*` codes, and HTTP 4xx statuses.
 */
function isClientError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) {
    return false;
  }
  const { code, status } = error as QueryErrorFields;
  if (typeof code === "string") {
    if (code === POSTGRES_INSUFFICIENT_PRIVILEGE || code.startsWith("PGRST")) {
      return true;
    }
  }
  return typeof status === "number" && status >= 400 && status < 500;
}
