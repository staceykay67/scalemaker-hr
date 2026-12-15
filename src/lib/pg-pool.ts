import type { PoolConfig } from "pg";

/**
 * Neon scale-to-zero can take well over 5 seconds to wake. A shorter timeout
 * fails the first query, and in the Google callback that drops a one-time
 * refresh token so the calendar stays disconnected.
 */
export const PG_CONNECTION_TIMEOUT_MS = 30_000;

export const PG_POOL_OPTIONS: Pick<PoolConfig, "max" | "connectionTimeoutMillis"> = {
  max: 1,
  connectionTimeoutMillis: PG_CONNECTION_TIMEOUT_MS,
};
