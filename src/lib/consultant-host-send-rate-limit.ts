import { getClientIp } from "@/lib/assessment-rate-limit";

const memory = new Map<string, { count: number; resetAt: number }>();

const MAX_SENDS = 8;
const WINDOW_MS = 60 * 60 * 1000;

export type SendLinkRateLimit = {
  limited: boolean;
  remaining: number;
  retryAfterSeconds: number;
};

export function sendLinkRateLimitKey(assessmentId: string, ip: string): string {
  return `${assessmentId.trim()}:${ip}`;
}

export function consumeSendLinkRateLimit(
  assessmentId: string,
  headers: Headers,
  nowMs = Date.now()
): SendLinkRateLimit {
  const ip = getClientIp(headers) || "unknown";
  const key = sendLinkRateLimitKey(assessmentId, ip);
  const row = memory.get(key);
  if (!row || nowMs >= row.resetAt) {
    memory.set(key, { count: 1, resetAt: nowMs + WINDOW_MS });
    return { limited: false, remaining: MAX_SENDS - 1, retryAfterSeconds: 0 };
  }
  if (row.count >= MAX_SENDS) {
    const retryAfterSeconds = Math.max(1, Math.ceil((row.resetAt - nowMs) / 1000));
    return { limited: true, remaining: 0, retryAfterSeconds };
  }
  row.count += 1;
  return { limited: false, remaining: MAX_SENDS - row.count, retryAfterSeconds: 0 };
}

export function resetSendLinkRateLimitForTests() {
  memory.clear();
}