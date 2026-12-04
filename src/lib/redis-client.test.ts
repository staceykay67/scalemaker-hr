import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { consumeAssessmentRateLimit, resetRateLimitStoresForTests } from "@/lib/assessment-rate-limit";
import { resetRedisUnavailableLogForTests } from "@/lib/redis-client";
import { readResultsRecord, resetResultsRecordForTests, saveResultsRecord } from "@/lib/results-record";

const originalFetch = globalThis.fetch;
const originalError = console.error;
const KEYS = ["KV_REST_API_URL", "KV_REST_API_TOKEN", "UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN"] as const;

function clearRedisEnv() {
  for (const key of KEYS) delete process.env[key];
}

afterEach(() => {
  clearRedisEnv();
  globalThis.fetch = originalFetch;
  console.error = originalError;
  resetResultsRecordForTests();
  resetRateLimitStoresForTests();
  resetRedisUnavailableLogForTests();
});

describe("shared Redis client", () => {
  it("reads without fetch keepalive and falls back when Redis throws", async () => {
    clearRedisEnv();
    await saveResultsRecord({
      submissionId: "submission-redis-read",
      likert: { q10: "disagree" },
      risks: [],
      firstName: "Jordan",
      lastName: "Lee",
      email: "jordan@example.com",
      savedAt: "2026-12-04T00:00:00.000Z",
    });

    process.env.KV_REST_API_URL = "http://127.0.0.1:9";
    process.env.KV_REST_API_TOKEN = "local-test-token";
    const logged: string[] = [];
    console.error = ((message: unknown) => {
      logged.push(String(message));
    }) as typeof console.error;
    let keepalive: boolean | undefined = true;
    let url = "";
    globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
      url = String(input);
      keepalive = init?.keepalive;
      throw new TypeError("fetch failed");
    }) as typeof fetch;

    const record = await readResultsRecord("submission-redis-read");
    await readResultsRecord("submission-redis-read");
    assert.equal(record?.likert.q10, "disagree");
    assert.notEqual(keepalive, true);
    assert.equal(url.includes("/pipeline"), false);
    assert.deepEqual(logged, ["Redis unavailable. TypeError: fetch failed"]);
    assert.equal(logged.join("\n").includes("local-test-token"), false);
    assert.equal(logged.join("\n").includes("127.0.0.1"), false);

    logged.length = 0;
    globalThis.fetch = (async () => {
      throw new Error("NOAUTH");
    }) as typeof fetch;
    await readResultsRecord("submission-redis-read");
    assert.match(logged.join("\n"), /could not be read from Redis\. Error: NOAUTH/);
    assert.equal(logged.join("\n").includes("Redis unavailable"), false);
  });

  it("uses the same client options for the rate limiter", async () => {
    resetRateLimitStoresForTests();
    let keepalive: boolean | undefined = true;
    globalThis.fetch = (async (_input: string | URL | Request, init?: RequestInit) => {
      keepalive = init?.keepalive;
      throw new TypeError("fetch failed");
    }) as typeof fetch;
    const decision = await consumeAssessmentRateLimit("203.0.113.10", {
      env: {
        KV_REST_API_URL: "http://127.0.0.1:9",
        KV_REST_API_TOKEN: "local-test-token",
      },
    });
    assert.equal(decision.limited, false);
    assert.notEqual(keepalive, true);
  });
});
