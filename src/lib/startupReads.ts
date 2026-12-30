import { ApiError } from "@/services/api";

// Allow about a minute of backoff when the API wakes up after being idle.
// Opt in only on read-only queries. In particular, never replay a checkout or login.
export function isStartupFailure(error: unknown) {
  return error instanceof ApiError
    ? [502, 503, 504].includes(error.status)
    : error instanceof TypeError || (error instanceof Error && error.name === "TimeoutError");
}

export const startupReadOptions = {
  retry: (failures: number, error: unknown) => failures < 7 && isStartupFailure(error),
  retryDelay: (attempt: number) => Math.min(1_000 * 2 ** attempt, 16_000),
};
