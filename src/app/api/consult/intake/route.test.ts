import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/consult/intake/route";
import { sampleIntake } from "@/lib/consult-intake";
import { getConsultStore, resetConsultStoreForTests } from "@/lib/consult-store";
import { CONTACT_EMAIL } from "@/lib/site-contact";

const originalEnv = { ...process.env };
const originalFetch = globalThis.fetch;
const assessmentId = "assessment-12345678";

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
    process.env.RESEND_API_KEY = "test-key";
    resetConsultStoreForTests();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    globalThis.fetch = originalFetch;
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

  it("saves a valid intake and emails Stacey the assessment id and summary", async () => {
    await getConsultStore().markPaid({
      assessmentId,
      email: "jordan@example.com",
      customerName: "Jordan Lee",
      stripeSessionId: "cs_test_intake",
    });
    const sent: Array<{ to?: string[]; subject?: string; text?: string }> = [];
    globalThis.fetch = (async (_url: string | URL, init?: RequestInit) => {
      sent.push(JSON.parse(String(init?.body)));
      return new Response(JSON.stringify({ id: "email_intake" }), { status: 200 });
    }) as typeof fetch;

    const response = await POST(request({ assessmentId, intake: sampleIntake() }));
    const body = (await response.json()) as { ok?: boolean };
    assert.equal(response.status, 200);
    assert.equal(body.ok, true);
    assert.equal(sent.length, 1);
    assert.deepEqual(sent[0].to, [CONTACT_EMAIL]);
    assert.equal(sent[0].subject, `Plan B consult intake ${assessmentId}`);
    assert.match(sent[0].text ?? "", new RegExp(`Assessment ID: ${assessmentId}`));
    assert.match(sent[0].text ?? "", /Headcount: 18 full-time/);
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
