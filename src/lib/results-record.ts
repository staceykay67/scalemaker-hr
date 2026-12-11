import { createRedisClient, hasRedisEnv, noteRedisUnavailable } from "@/lib/redis-client";
import { publicResultsEmailError } from "@/lib/results-email-guard";
import { readSystemsAnswers, type SystemsAnswers } from "@/lib/systems-data";

export type StoredPriorities = {
  outcomes: string[];
  outcomeOther: string;
  timeline: string;
  interest?: string;
};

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
  systems?: SystemsAnswers | null;
  profile?: Record<string, string>;
  priorities?: StoredPriorities | null;
};

const memory = new Map<string, StoredResults>();

export function resetResultsRecordForTests() {
  memory.clear();
}

function safeError(error: unknown): string {
  return publicResultsEmailError(error).replace(/\d{1,3}(?:\.\d{1,3}){3}/g, "[ip]");
}

function redisClient() {
  const client = createRedisClient();
  if (!client) throw new Error("Redis is not configured.");
  return client;
}

function normalize(record: StoredResults, prior: StoredResults | null = null): StoredResults | null {
  const submissionId = record.submissionId.trim().slice(0, 80);
  if (!submissionId) return null;
  const likert: Record<string, string> = {};
  for (const [key, value] of Object.entries(record.likert ?? {})) {
    if (typeof value === "string" && value.trim()) likert[key.slice(0, 12)] = value.slice(0, 40);
  }
  const profile: Record<string, string> = {};
  const sourceProfile = record.profile ?? prior?.profile;
  if (sourceProfile && typeof sourceProfile === "object") {
    for (const [key, value] of Object.entries(sourceProfile)) {
      if (typeof value === "string" && value.trim()) profile[key.slice(0, 40)] = value.slice(0, 200);
    }
  }
  return {
    submissionId,
    likert,
    risks: (record.risks ?? []).map((risk) => String(risk).slice(0, 40)).slice(0, 20),
    firstName: record.firstName.slice(0, 80),
    lastName: record.lastName.slice(0, 80),
    email: record.email.slice(0, 200),
    savedAt: record.savedAt || prior?.savedAt || new Date().toISOString(),
    systems: readSystemsAnswers(record.systems) ?? prior?.systems ?? null,
    profile: Object.keys(profile).length ? profile : prior?.profile,
    priorities: normalizePriorities(record.priorities, prior?.priorities),
  };
}

function normalizePriorities(
  value: StoredPriorities | null | undefined,
  prior: StoredPriorities | null | undefined
): StoredPriorities | null | undefined {
  const source = value ?? prior;
  if (!source || typeof source !== "object") return prior;
  const outcomes = (source.outcomes ?? [])
    .map((item) => String(item).trim().slice(0, 120))
    .filter(Boolean)
    .slice(0, 5);
  const outcomeOther =
    typeof source.outcomeOther === "string" ? source.outcomeOther.trim().slice(0, 300) : "";
  const timeline = typeof source.timeline === "string" ? source.timeline.trim().slice(0, 120) : "";
  const interest =
    typeof source.interest === "string" ? source.interest.trim().slice(0, 40) : undefined;
  if (!outcomes.length && !outcomeOther && !timeline && !interest) {
    return prior;
  }
  return {
    outcomes,
    outcomeOther,
    timeline,
    interest: interest || undefined,
  };
}

export async function saveResultsRecord(record: StoredResults): Promise<void> {
  const prior = await readResultsRecord(record.submissionId);
  const stored = normalize(record, prior);
  if (!stored) return;
  const payload = JSON.stringify(stored);
  if (payload.length > 100_000) return;
  if (hasRedisEnv()) {
    try {
      await redisClient().set(`${PREFIX}${stored.submissionId}`, payload, { ex: TTL_SECONDS });
      return;
    } catch (error) {
      if (!noteRedisUnavailable(error)) {
        console.error(`Results record was not saved to Redis. ${safeError(error)}`);
      }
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
      if (!noteRedisUnavailable(error)) {
        console.error(`Results record could not be read from Redis. ${safeError(error)}`);
      }
    }
  }
  return memory.get(id) ?? null;
}

export async function saveResultsSystems(submissionId: string, systems: SystemsAnswers): Promise<void> {
  const existing = await readResultsRecord(submissionId);
  await saveResultsRecord({
    submissionId,
    likert: existing?.likert ?? {},
    risks: existing?.risks ?? [],
    firstName: existing?.firstName ?? "",
    lastName: existing?.lastName ?? "",
    email: existing?.email ?? "",
    savedAt: existing?.savedAt ?? new Date().toISOString(),
    systems,
    priorities: existing?.priorities,
  });
}

export async function saveResultsPriorities(
  submissionId: string,
  priorities: StoredPriorities
): Promise<void> {
  const existing = await readResultsRecord(submissionId);
  await saveResultsRecord({
    submissionId,
    likert: existing?.likert ?? {},
    risks: existing?.risks ?? [],
    firstName: existing?.firstName ?? "",
    lastName: existing?.lastName ?? "",
    email: existing?.email ?? "",
    savedAt: existing?.savedAt ?? new Date().toISOString(),
    systems: existing?.systems,
    priorities,
  });
}
