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
