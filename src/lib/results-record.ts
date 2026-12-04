import { Redis } from "@upstash/redis";
import { hasRedisEnv } from "@/lib/assessment-rate-limit";
import { publicResultsEmailError } from "@/lib/results-email-guard";

const PREFIX = "results-record:";
const TTL_SECONDS = 60 * 60 * 24 * 30;

export type StoredResults = {
  submissionId: string;
  likert: Record<string, string>;
  risks: string[];
  firstName: string;
  lastName: string;
  email: string;
  savedAt: string;
};

const memory = new Map<string, StoredResults>();

export function resetResultsRecordForTests() {
  memory.clear();
}

function safeError(error: unknown): string {
  return publicResultsEmailError(error).replace(/\d{1,3}(?:\.\d{1,3}){3}/g, "[ip]");
}

function redisClient(): Redis {
  const url = (process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || "").trim();
  const token = (process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || "").trim();
  return new Redis({
    url,
    token,
    keepAlive: false,
    enableAutoPipelining: false,
    retry: { retries: 1, backoff: () => 50 },
  });
}

function normalize(record: StoredResults): StoredResults | null {
  const submissionId = record.submissionId.trim().slice(0, 80);
  if (!submissionId) return null;
  const likert: Record<string, string> = {};
  for (const [key, value] of Object.entries(record.likert ?? {})) {
    if (typeof value === "string" && value.trim()) likert[key.slice(0, 12)] = value.slice(0, 40);
  }
  return {
    submissionId,
    likert,
    risks: (record.risks ?? []).map((risk) => String(risk).slice(0, 40)).slice(0, 20),
    firstName: record.firstName.slice(0, 80),
    lastName: record.lastName.slice(0, 80),
    email: record.email.slice(0, 200),
    savedAt: record.savedAt || new Date().toISOString(),
  };
}

export async function saveResultsRecord(record: StoredResults): Promise<void> {
  const stored = normalize(record);
  if (!stored) return;
  const payload = JSON.stringify(stored);
  if (payload.length > 100_000) return;
  if (hasRedisEnv()) {
    try {
      await redisClient().set(`${PREFIX}${stored.submissionId}`, payload, { ex: TTL_SECONDS });
      return;
    } catch (error) {
      console.error(`Results record was not saved to Redis. ${safeError(error)}`);
    }
  }
  memory.set(stored.submissionId, stored);
}

export async function readResultsRecord(submissionId: string): Promise<StoredResults | null> {
  const id = submissionId.trim().slice(0, 80);
  if (!id) return null;
  if (hasRedisEnv()) {
    try {
      const raw = await redisClient().get<string | StoredResults>(`${PREFIX}${id}`);
      if (!raw) return memory.get(id) ?? null;
      const parsed = typeof raw === "string" ? (JSON.parse(raw) as StoredResults) : raw;
      return normalize(parsed);
    } catch (error) {
      console.error(`Results record could not be read from Redis. ${safeError(error)}`);
    }
  }
  return memory.get(id) ?? null;
}
