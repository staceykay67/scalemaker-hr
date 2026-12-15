import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { postAssessmentToHris } from "./hris-assessment-ingest";

const originalEnv = { ...process.env };
const originalFetch = globalThis.fetch;

const sampleLead = {
  contact: {
    firstName: "Jordan",
    lastName: "Lee",
    businessName: "Example Co",
    email: "jordan@example.test",
    phone: "",
    issue: "",
    schedule: "",
  },
  submissionId: "sub-ingest-42",
} as const;

describe("postAssessmentToHris", () => {
  beforeEach(() => {
    process.env.HRIS_ASSESSMENT_INGEST_URL = "https://hris.example.test/api/assessment-ingest";
    process.env.HRIS_ASSESSMENT_INGEST_SECRET = "ingest-test-secret";
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    globalThis.fetch = originalFetch;
  });

  it("skips when env is unset", async () => {
    delete process.env.HRIS_ASSESSMENT_INGEST_URL;
    delete process.env.HRIS_ASSESSMENT_INGEST_SECRET;
    let called = false;
    globalThis.fetch = (async () => {
      called = true;
      return new Response(null, { status: 200 });
    }) as typeof fetch;
    await postAssessmentToHris({ ...sampleLead });
    assert.equal(called, false);
  });

  it("sends the secret header and JSON body with contact.email and submissionId", async () => {
    let seenUrl = "";
    let seenInit: RequestInit | undefined;
    globalThis.fetch = (async (input, init) => {
      seenUrl = String(input);
      seenInit = init;
      return new Response(JSON.stringify({ ok: true }), { status: 201 });
    }) as typeof fetch;

    await postAssessmentToHris({ ...sampleLead });

    assert.equal(seenUrl, "https://hris.example.test/api/assessment-ingest");
    assert.equal(seenInit?.method, "POST");
    const headers = seenInit?.headers as Record<string, string>;
    assert.equal(headers["x-assessment-ingest-secret"], "ingest-test-secret");
    assert.equal(headers["Content-Type"], "application/json");
    const parsed = JSON.parse(String(seenInit?.body)) as {
      contact?: { email?: string };
      submissionId?: string;
    };
    assert.equal(parsed.contact?.email, "jordan@example.test");
    assert.equal(parsed.submissionId, "sub-ingest-42");
  });

  it("swallows fetch rejections", async () => {
    globalThis.fetch = (async () => {
      throw new Error("network down");
    }) as typeof fetch;
    await assert.doesNotReject(postAssessmentToHris({ ...sampleLead }));
  });
});