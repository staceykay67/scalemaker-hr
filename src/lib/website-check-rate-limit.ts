import {
  createMemoryRateLimitStore,
  getClientIp,
  getRateLimitStore,
  normalizeIp,
  parsePositiveInt,
  type RateLimitDecision,
  type RateLimitStore,
} from "@/lib/assessment-rate-limit";

const KEY_PREFIX = "consult-website-check:";

const DEFAULT_MAX = 40;
const DEFAULT_WINDOW_MINUTES = 15;

export function getWebsiteCheckRateLimitConfig(env: NodeJS.ProcessEnv = process.env): {
  max: number;
  windowMs: number;
} {
  const max = parsePositiveInt(env.WEBSITE_CHECK_RATE_LIMIT_MAX, DEFAULT_MAX);
  const windowMinutes = parsePositiveInt(
    env.WEBSITE_CHECK_RATE_LIMIT_WINDOW_MINUTES,
    DEFAULT_WINDOW_MINUTES
  );
  return { max, windowMs: windowMinutes * 60 * 1000 };
}

function toDecision(count: number, resetAt: number, max: number, nowMs: number): RateLimitDecision {
  const limited = count > max;
  const remaining = Math.max(0, max - count);
  const retryAfterSeconds = Math.max(0, Math.ceil((resetAt - nowMs) / 1000));
  return { limited, limit: max, remaining, retryAfterSeconds, resetAt };
}

export async function consumeWebsiteCheckRateLimit(
  ip: string,
  options?: { store?: RateLimitStore; env?: NodeJS.ProcessEnv; now?: () => number }
): Promise<RateLimitDecision> {
  const env = options?.env ?? process.env;
  const { max, windowMs } = getWebsiteCheckRateLimitConfig(env);
  const now = options?.now ?? Date.now;
  const store = options?.store ?? getRateLimitStore(env as Record<string, string | undefined>);
  try {
    const entry = await store.increment(`${KEY_PREFIX}${normalizeIp(ip)}`, windowMs);
    return toDecision(entry.count, entry.resetAt, max, now());
  } catch {
    return {
      limited: false,
      limit: max,
      remaining: max,
      retryAfterSeconds: 0,
      resetAt: now() + windowMs,
    };
  }
}

export { getClientIp, createMemoryRateLimitStore };