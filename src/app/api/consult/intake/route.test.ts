import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/consult/intake/route";
import { sampleIntake } from "@/lib/consult-intake";
import { setPublicPageLookupForTests } from "@/lib/public-page";
import { getConsultStore, resetConsultStoreForTests } from "@/lib/consult-store";

const originalEnv = { ...process.env };
const originalFetch = globalThis.fetch;
const originalWarn = console.warn;
const assessmentId = "assessment-12345678";
const FORMSPREE_KEYS = [
  "FORMSPREE_ASSESSMENT_ID",
  "FORMSPREE_CONTACT_ID",
  "FORMSPREE_FORM_ID",
  "FORMSPREE_ASSESSMENT",
  "FORMSPREE_CONTACT",
  "FORMSPREE_FORM",
  "NEXT_PUBLIC_FORMSPREE_ASSESSMENT",
  "NEXT_PUBLIC_FORMSPREE_CONTACT",
  "NEXT_PUBLIC_FORMSPREE_FORM",
] as const;

function clearMailEnv() {
  delete process.env.RESEND_API_KEY;
  for (const key of FORMSPREE_KEYS) delete process.env[key];
}

function request(body: unknown) {
  return new NextRequest("http://localhost:43127/api/consult/intake", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/consult/intake", () => {
  beforeEach(() => {
    process.env.CONSULT_STORE = "memory";
    delete process.env.DATABASE_URL;
    delete process.env.AI_GATEWAY_API_KEY;
    delete process.env.VERCEL_OIDC_TOKEN;
    delete process.env.KV_REST_API_URL;
    delete process.env.KV_REST_API_TOKEN;
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    delete (globalThis as unknown as Record<symbol, unknown>)[Symbol.for("@vercel/request-context")];
    clearMailEnv();
    process.env.FORMSPREE_ASSESSMENT_ID = "test-assessment-form";
    resetConsultStoreForTests();
    setPublicPageLookupForTests(async () => ["93.184.216.34"]);
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    globalThis.fetch = originalFetch;
    console.warn = originalWarn;
    setPublicPageLookupForTests(null);
  });

  it("rejects an unpaid assessment and an invalid intake", async () => {
    const unpaid = await POST(request({ assessmentId, intake: sampleIntake() }));
    assert.equal(unpaid.status, 409);

    await getConsultStore().markPaid({
      assessmentId,
      email: "jordan@example.com",
      customerName: "Jordan Lee",
      stripeSessionId: "cs_test_intake",
    });
    const invalid = await POST(
      request({ assessmentId, intake: sampleIntake({ legalName: "" }) })
    );
    const invalidBody = (await invalid.json()) as { fields?: { legalName?: string } };
    assert.equal(invalid.status, 400);
    assert.match(invalidBody.fields?.legalName ?? "", /legal name/);
  });

  it("saves a valid intake and posts the assessment id and summary to Formspree", async () => {
    await getConsultStore().markPaid({
      assessmentId,
      email: "jordan@example.com",
      customerName: "Jordan Lee",
      stripeSessionId: "cs_test_intake",
    });
    const sent: Array<{ url: string; body: Record<string, string> }> = [];
    globalThis.fetch = (async (url: string | URL, init?: RequestInit) => {
      sent.push({ url: String(url), body: JSON.parse(String(init?.body)) });
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }) as typeof fetch;

    const response = await POST(request({ assessmentId, intake: sampleIntake() }));
    const body = (await response.json()) as { ok?: boolean };
    assert.equal(response.status, 200);
    assert.equal(body.ok, true);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].url, "https://formspree.io/f/test-assessment-form");
    assert.equal(sent[0].body._subject, `Plan B Business Profile ${assessmentId}`);
    assert.equal(sent[0].body.email, "jordan@example.com");
    assert.match(sent[0].body.message ?? "", new RegExp(`Assessment ID: ${assessmentId}`));
    assert.match(sent[0].body.message ?? "", /Headcount: 18 full-time/);
    assert.match(sent[0].body.message ?? "", /Category scores:\nScores were not available\./);
    assert.match(sent[0].body.message ?? "", /plan draft/i);
    const stored = await getConsultStore().getByAssessmentId(assessmentId);
    assert.equal(stored?.intake?.legalName, "Jordan Lee");
  });

  it("saves the intake and returns success when Formspree is not configured", async () => {
    clearMailEnv();
    await getConsultStore().markPaid({
      assessmentId,
      email: "jordan@example.com",
      customerName: "Jordan Lee",
      stripeSessionId: "cs_test_intake",
    });
    const warnings: string[] = [];
    console.warn = (message?: unknown) => {
      warnings.push(String(message));
    };
    let calls = 0;
    globalThis.fetch = (async () => {
      calls += 1;
      return new Response("{}", { status: 200 });
    }) as typeof fetch;

    const response = await POST(request({ assessmentId, intake: sampleIntake({ website: "" }) }));
    const body = (await response.json()) as { ok?: boolean; notified?: boolean };
    assert.equal(response.status, 200);
    assert.equal(body.ok, true);
    assert.equal(body.notified, false);
    assert.equal(calls, 0);
    assert.match(warnings.join("\n"), /Business Profile notification skipped: Formspree is not configured/);
    const stored = await getConsultStore().getByAssessmentId(assessmentId);
    assert.equal(stored?.intake?.legalName, "Jordan Lee");
  });

  it("rejects a Social Security number field before saving", async () => {
    await getConsultStore().markPaid({
      assessmentId,
      email: "jordan@example.com",
      customerName: "Jordan Lee",
      stripeSessionId: "cs_test_intake",
    });
    let calls = 0;
    globalThis.fetch = (async () => {
      calls += 1;
      return new Response("{}", { status: 200 });
    }) as typeof fetch;
    const response = await POST(
      request({ assessmentId, intake: { ...sampleIntake(), ssn: "123-45-6789" } })
    );
    assert.equal(response.status, 400);
    assert.equal(calls, 0);
    assert.equal((await getConsultStore().getByAssessmentId(assessmentId))?.intake, null);
  });
});
