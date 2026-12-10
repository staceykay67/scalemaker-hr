import assert from "node:assert/strict";
import http from "node:http";
import { afterEach, beforeEach, describe, it } from "node:test";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/results-email/route";
import { RESULTS_UNAVAILABLE } from "@/lib/results-email";
import { resetResultsEmailGuard } from "@/lib/results-email-guard";
import { resetRedisUnavailableLogForTests } from "@/lib/redis-client";
import { SCORED_QUESTIONS } from "@/lib/assessment-data";

const originalFetch = globalThis.fetch;
const originalKey = process.env.RESEND_API_KEY;
const originalError = console.error;
const redisEnvKeys = [
  "KV_REST_API_URL",
  "KV_REST_API_TOKEN",
  "UPSTASH_REDIS_REST_URL",
  "UPSTASH_REDIS_REST_TOKEN",
] as const;
const originalRedis = Object.fromEntries(
  redisEnvKeys.map((key) => [key, process.env[key]])
) as Partial<Record<(typeof redisEnvKeys)[number], string | undefined>>;

function clearRedisEnv() {
  for (const key of redisEnvKeys) delete process.env[key];
}

function restoreRedisEnv() {
  for (const key of redisEnvKeys) {
    if (originalRedis[key] === undefined) delete process.env[key];
    else process.env[key] = originalRedis[key];
  }
}

function request(body: Record<string, unknown>) {
  return new NextRequest("http://localhost/api/results-email", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

function likert(value: string) {
  return Object.fromEntries(SCORED_QUESTIONS.map((question) => [question.id, value]));
}

const payload = {
  submissionId: "submission-1",
  contact: { firstName: "Jordan", email: "jordan@example.com" },
  likert: likert("agree"),
  risks: ["none"],
};

describe("POST /api/results-email", () => {
  beforeEach(() => {
    clearRedisEnv();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    console.error = originalError;
    if (originalKey === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = originalKey;
    restoreRedisEnv();
    resetResultsEmailGuard();
  });

  it("does not call Resend when the key is missing and still returns an error", async () => {
    delete process.env.RESEND_API_KEY;
    let calls = 0;
    globalThis.fetch = (async () => {
      calls += 1;
      return new Response("{}", { status: 200 });
    }) as typeof fetch;
    const response = await POST(request({ ...payload, submissionId: "missing-key" }));
    const body = (await response.json()) as { ok?: boolean; retryAllowed?: boolean };
    assert.equal(response.status, 502);
    assert.equal(body.ok, false);
    assert.equal(body.retryAllowed, true);
    assert.equal(calls, 0);
  });

  it("sends once and treats a replay as already sent", async () => {
    process.env.RESEND_API_KEY = "test-key";
    const sent: unknown[] = [];
    globalThis.fetch = (async (_url: string | URL, init?: RequestInit) => {
      sent.push(JSON.parse(String(init?.body)));
      return new Response(JSON.stringify({ id: "email_1" }), { status: 200 });
    }) as typeof fetch;

    const first = await POST(request({ ...payload, submissionId: "once" }));
    const firstBody = (await first.json()) as { ok?: boolean; sentTo?: string };
    const second = await POST(request({ ...payload, submissionId: "once" }));
    const secondBody = (await second.json()) as { ok?: boolean; alreadySent?: boolean };

    assert.equal(first.status, 200);
    assert.equal(firstBody.sentTo, "jordan@example.com");
    assert.equal(second.status, 200);
    assert.equal(secondBody.alreadySent, true);
    assert.equal(sent.length, 1);
    const message = sent[0] as {
      from: string;
      reply_to: string;
      to: string[];
      html: string;
      text: string;
      attachments?: Array<{ filename: string; content: string; content_type?: string }>;
    };
    assert.equal(message.from, "Scalemaker HR <results@scalemakerhr.com>");
    assert.equal(message.reply_to, "staceykay@scalemakerhr.com");
    assert.deepEqual(message.to, ["jordan@example.com"]);
    assert.match(message.html, /80%: Scale Ready/);
    assert.match(message.text, /Attached is a short outline of your 90-day plan/);
    assert.match(
      message.html,
      /<p><strong>Attached is a short outline of your 90-day plan\.<\/strong><\/p>/
    );
    assert.equal(message.attachments?.length, 1);
    assert.match(message.attachments?.[0].filename ?? "", /Jordan - Plan outline\.pdf$/);
    assert.equal(message.attachments?.[0].content_type, "application/pdf");
    assert.equal(
      Buffer.from(message.attachments?.[0].content ?? "", "base64").subarray(0, 5).toString(),
      "%PDF-"
    );
  });

  it("allows one retry after Resend fails", async () => {
    process.env.RESEND_API_KEY = "test-key";
    let calls = 0;
    globalThis.fetch = (async () => {
      calls += 1;
      return new Response(JSON.stringify({ message: "no" }), { status: 500 });
    }) as typeof fetch;

    const first = await POST(request({ ...payload, submissionId: "retry" }));
    const firstBody = (await first.json()) as { retryAllowed?: boolean };
    const second = await POST(request({ ...payload, submissionId: "retry" }));
    const secondBody = (await second.json()) as { retryAllowed?: boolean };
    const third = await POST(request({ ...payload, submissionId: "retry" }));

    assert.equal(first.status, 502);
    assert.equal(firstBody.retryAllowed, true);
    assert.equal(second.status, 502);
    assert.equal(secondBody.retryAllowed, false);
    assert.equal(third.status, 409);
    assert.equal(calls, 2);
  });

  it("returns a distinct error when the saved answers are missing", async () => {
    clearRedisEnv();
    let calls = 0;
    globalThis.fetch = (async () => {
      calls += 1;
      return new Response("{}", { status: 200 });
    }) as typeof fetch;
    const response = await POST(
      request({
        email: "staceykay+consulttest@example.com",
        submissionId: "7adc5e54-40cb-48e0-b4cf-5ec3ccfa0713",
      })
    );
    const body = (await response.json()) as { error?: string; code?: string; retryAllowed?: boolean };
    assert.equal(response.status, 404);
    assert.equal(body.error, RESULTS_UNAVAILABLE);
    assert.equal(body.code, "results_unavailable");
    assert.equal(body.retryAllowed, false);
    assert.equal(calls, 0);
  });

  it("logs a Redis failure without the token and still sends", async () => {
    resetRedisUnavailableLogForTests();
    clearRedisEnv();
    process.env.KV_REST_API_URL = "http://127.0.0.1:9";
    process.env.KV_REST_API_TOKEN = "local-test-token";
    process.env.RESEND_API_KEY = "test-key";
    const logged: string[] = [];
    console.error = ((message: unknown) => {
      logged.push(String(message));
    }) as typeof console.error;
    let resendCalls = 0;
    globalThis.fetch = (async (input: string | URL) => {
      const url = String(input);
      if (url.includes("api.resend.com")) {
        resendCalls += 1;
        return new Response(JSON.stringify({ id: "email_1" }), { status: 200 });
      }
      throw new TypeError("fetch failed");
    }) as typeof fetch;

    const started = Date.now();
    const response = await POST(request({ ...payload, submissionId: "redis-down" }));
    const body = (await response.json()) as { ok?: boolean; sentTo?: string };
    assert.equal(response.status, 200);
    assert.equal(body.sentTo, "jordan@example.com");
    assert.equal(resendCalls, 1);
    assert.ok(Date.now() - started < 2000);
    assert.match(logged.join("\n"), /Redis unavailable\. TypeError: fetch failed/);
    assert.equal(logged.join("\n").includes("local-test-token"), false);
    assert.equal(logged.join("\n").includes("127.0.0.1"), false);
  });

  it("claims through a local Redis mock once, then treats a replay as already sent", async () => {
    const store = new Map<string, string>();
    const server = http.createServer(async (req, res) => {
      const chunks: Buffer[] = [];
      for await (const chunk of req) chunks.push(chunk as Buffer);
      const command = JSON.parse(Buffer.concat(chunks).toString()) as unknown[];
      const name = String(command[0]).toLowerCase();
      const key = String(command[1] ?? "");
      let result: string | number | null = null;
      if (name === "get") result = store.has(key) ? (store.get(key) as string) : null;
      else if (name === "set") {
        const nx = command.includes("nx");
        if (nx && store.has(key)) result = null;
        else {
          store.set(key, String(command[2]));
          result = "OK";
        }
      } else if (name === "incr") {
        const next = Number(store.get(key) || 0) + 1;
        store.set(key, String(next));
        result = next;
      } else if (name === "expire" || name === "del") {
        if (name === "del") store.delete(key);
        result = 1;
      }
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ result }));
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("mock redis did not bind");

    clearRedisEnv();
    process.env.KV_REST_API_URL = `http://127.0.0.1:${address.port}`;
    process.env.KV_REST_API_TOKEN = "local-test-token";
    process.env.RESEND_API_KEY = "test-key";
    const realFetch = originalFetch;
    let resendCalls = 0;
    globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("api.resend.com")) {
        resendCalls += 1;
        return new Response(JSON.stringify({ id: "email_1" }), { status: 200 });
      }
      return realFetch(input, init);
    }) as typeof fetch;

    try {
      const first = await POST(request({ ...payload, submissionId: "kv-once" }));
      const second = await POST(request({ ...payload, submissionId: "kv-once" }));
      const secondBody = (await second.json()) as { alreadySent?: boolean };
      assert.equal(first.status, 200);
      assert.equal(second.status, 200);
      assert.equal(secondBody.alreadySent, true);
      assert.equal(resendCalls, 1);
      assert.equal([...store.keys()].some((key) => key.includes("/pipeline")), false);
    } finally {
      await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
    }
  });

  it("logs an unexpected failure without returning the missing-results error", async () => {
    clearRedisEnv();
    const logged: string[] = [];
    console.error = ((message: unknown) => {
      logged.push(String(message));
    }) as typeof console.error;
    const response = await POST(
      new NextRequest("http://localhost/api/results-email", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{",
      })
    );
    const body = (await response.json()) as { error?: string; retryAllowed?: boolean };
    assert.equal(response.status, 400);
    assert.equal(body.error, "Could not email these results.");
    assert.equal(body.retryAllowed, true);
    assert.match(logged.join("\n"), /Results email request failed/);
    assert.equal(body.error === RESULTS_UNAVAILABLE, false);
  });
});
