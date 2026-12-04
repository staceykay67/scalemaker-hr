import { Redis } from "@upstash/redis";

type EnvLike = Record<string, string | undefined>;

export function redisRestCredentials(
  env: EnvLike = process.env
): { url: string; token: string } | null {
  const url = (env.UPSTASH_REDIS_REST_URL || env.KV_REST_API_URL || "").trim();
  const token = (env.UPSTASH_REDIS_REST_TOKEN || env.KV_REST_API_TOKEN || "").trim();
  if (!url || !token) return null;
  return { url, token };
}

export function hasRedisEnv(env: EnvLike = process.env): boolean {
  return redisRestCredentials(env) !== null;
}

/**
 * One Redis client for every server path. keepAlive stays off because the
 * default makes fetch set keepalive, and Vercel throws TypeError on those
 * POST bodies. One retry keeps a dead store from blocking the request.
 */
export function createRedisClient(env: EnvLike = process.env): Redis | null {
  const creds = redisRestCredentials(env);
  if (!creds) return null;
  return new Redis({
    url: creds.url,
    token: creds.token,
    keepAlive: false,
    enableAutoPipelining: false,
    retry: { retries: 1, backoff: () => 50 },
  });
}

const NETWORK_CODES = new Set([
  "ECONNREFUSED",
  "ENOTFOUND",
  "EAI_AGAIN",
  "ECONNRESET",
  "ETIMEDOUT",
  "UND_ERR_CONNECT_TIMEOUT",
  "UND_ERR_SOCKET",
  "UND_ERR_HEADERS_TIMEOUT",
]);

let redisUnavailableLogged = false;

export function resetRedisUnavailableLogForTests(): void {
  redisUnavailableLogged = false;
}

function errorCode(error: unknown): string {
  if (!error || typeof error !== "object") return "";
  const record = error as { code?: unknown; cause?: unknown };
  if (typeof record.code === "string") return record.code;
  if (record.cause && typeof record.cause === "object") {
    const code = (record.cause as { code?: unknown }).code;
    if (typeof code === "string") return code;
  }
  return "";
}

export function isRedisNetworkError(error: unknown): boolean {
  if (NETWORK_CODES.has(errorCode(error))) return true;
  const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  return /fetch failed|ECONNREFUSED|ENOTFOUND|ETIMEDOUT/i.test(message);
}

function redactRedisError(error: unknown): string {
  const name = error instanceof Error && error.name ? error.name : "Error";
  const message = error instanceof Error ? error.message : "Unknown error";
  return `${name}: ${message}`
    .replace(/Bearer\s+\S+/gi, "Bearer [redacted]")
    .replace(/https?:\/\/\S+/gi, "[url]")
    .replace(/\b\d{1,3}(?:\.\d{1,3}){3}\b/g, "[ip]")
    .slice(0, 240);
}

/** One line per process when Redis cannot be reached. Later calls stay quiet. */
export function noteRedisUnavailable(error: unknown): boolean {
  if (!isRedisNetworkError(error)) return false;
  if (!redisUnavailableLogged) {
    redisUnavailableLogged = true;
    console.error(`Redis unavailable. ${redactRedisError(error)}`);
  }
  return true;
}
