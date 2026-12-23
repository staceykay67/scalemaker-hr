import {
  createMemoryRateLimitStore,
  getClientIp,
  getRateLimitStore,
  parsePositiveInt,
  type RateLimitDecision,
  type RateLimitStore,
} from "@/lib/assessment-rate-limit";

export { getClientIp };

const IP_PREFIX = "book-rl:ip:";
const EMAIL_PREFIX = "book-rl:email:";

type EnvMap = Record<string, string | undefined>;

export function getBookRateLimitConfig(env: EnvMap = process.env): {
  maxPerIp: number;
  maxPerEmail: number;
  windowMs: number;
} {
  const windowHours = parsePositiveInt(env.BOOK_RATE_LIMIT_WINDOW_HOURS, 1);
  return {
    maxPerIp: parsePositiveInt(env.BOOK_RATE_LIMIT_MAX_PER_IP, 12),
    maxPerEmail: parsePositiveInt(env.BOOK_RATE_LIMIT_MAX_PER_EMAIL, 4),
    windowMs: windowHours * 60 * 60 * 1000,
  };
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

async function consumeKey(
  store: RateLimitStore,
  key: string,
  max: number,
  windowMs: number,
  nowMs: number
): Promise<RateLimitDecision> {
  const { count, resetAt } = await store.increment(key, windowMs);
  const limited = count > max;
  const remaining = Math.max(0, max - count);
  const retryAfterSeconds = Math.max(0, Math.ceil((resetAt - nowMs) / 1000));
  return { limited, limit: max, remaining, retryAfterSeconds, resetAt };
}

export async function consumeBookRateLimit(input: {
  ip: string;
  email: string;
  env?: EnvMap;
  store?: RateLimitStore;
  nowMs?: number;
}): Promise<
  | { limited: false }
  | { limited: true; retryAfterSeconds: number; scope: "ip" | "email" }
> {
  const env = input.env ?? process.env;
  const store = input.store ?? getRateLimitStore(env);
  const nowMs = input.nowMs ?? Date.now();
  const config = getBookRateLimitConfig(env);

  const ipDecision = await consumeKey(
    store,
    `${IP_PREFIX}${input.ip}`,
    config.maxPerIp,
    config.windowMs,
    nowMs
  );
  if (ipDecision.limited) {
    return { limited: true, retryAfterSeconds: ipDecision.retryAfterSeconds, scope: "ip" };
  }

  const emailKey = `${EMAIL_PREFIX}${normalizeEmail(input.email)}`;
  const emailDecision = await consumeKey(
    store,
    emailKey,
    config.maxPerEmail,
    config.windowMs,
    nowMs
  );
  if (emailDecision.limited) {
    return { limited: true, retryAfterSeconds: emailDecision.retryAfterSeconds, scope: "email" };
  }

  return { limited: false };
}

export function createBookMemoryRateLimitStore(now?: () => number): RateLimitStore {
  return createMemoryRateLimitStore(now);
}