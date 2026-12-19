import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { NextRequest } from "next/server";
import { GET, POST } from "@/app/api/admin/clients/approve/route";
import {
  readAssessmentSubmission,
  resetAssessmentSubmissionsStoreForTests,
  saveAssessmentSubmission,
  saveAssessmentSubmissionResults,
} from "@/lib/assessment-submissions-store";
import { sampleIntake } from "@/lib/consult-intake";
import { ADMIN_SECRET_HEADER } from "@/lib/google-calendar-admin-auth";
import { getConsultStore, resetConsultStoreForTests } from "@/lib/consult-store";
import { emptySystemsAnswers } from "@/lib/systems-data";

const originalEnv = { ...process.env };
const originalFetch = globalThis.fetch;
const assessmentId = "assessment-12345678";
const adminHeaders = { [ADMIN_SECRET_HEADER]: "expected-admin-secret" };

function postRequest(body: unknown, headers?: Record<string, string>) {
  return new NextRequest("http://localhost:43127/api/admin/clients/approve", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

function getRequest(query: string, headers?: Record<string, string>) {
  return new NextRequest(`http://localhost:43127/api/admin/clients/approve?${query}`, {
    method: "GET",
    headers: { ...headers },
  });
}

async function seedConsultWithIntake() {
  const store = getConsultStore();
  await store.markPaid({
    assessmentId,
    email: "jordan@example.com",
    customerName: "Jordan Lee",
    stripeSessionId: "cs_test_approve",
  });
  await store.saveIntake(assessmentId, sampleIntake({ legalName: "Amphibian LLC" }), {
    markComplete: true,
  });
}

describe("admin /api/admin/clients/approve", () => {
  beforeEach(() => {
    process.env = { ...originalEnv };
    process.env.CONSULT_STORE = "memory";
    delete process.env.DATABASE_URL;
    process.env.GOOGLE_CALENDAR_ADMIN_SECRET = "expected-admin-secret";
    resetConsultStoreForTests();
    resetAssessmentSubmissionsStoreForTests();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    globalThis.fetch = originalFetch;
    resetConsultStoreForTests();
    resetAssessmentSubmissionsStoreForTests();
  });

  it("returns 401 when the admin secret is missing or wrong", async () => {
    await seedConsultWithIntake();
    const missing = await POST(postRequest({ assessmentId }));
    assert.equal(missing.status, 401);
    const wrong = await POST(postRequest({ assessmentId }, { [ADMIN_SECRET_HEADER]: "nope" }));
    assert.equal(wrong.status, 401);
  });

  it("creates a platform profile with assessment and intake (success)", async () => {
    process.env.COMMAND_CENTER_BASE_URL = "https://command.example.test";
    process.env.PLATFORM_API_SECRET = "platform-secret";
    await seedConsultWithIntake();
    await saveAssessmentSubmission({
      contact: {
        firstName: "Jordan",
        lastName: "Lee",
        businessName: "Amphibian",
        email: "jordan@example.com",
        phone: "",
        issue: "",
        schedule: "",
      },
      submissionId: assessmentId,
      likert: { q1: "agree" },
    });
    await saveAssessmentSubmissionResults(assessmentId, {
      priorities: { hiring: 0.8 },
      systems: emptySystemsAnswers(),
    });

    let seenBody: Record<string, unknown> | undefined;
    globalThis.fetch = (async (_input, init) => {
      seenBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
      return new Response(
        JSON.stringify({
          ok: true,
          platformId: "C-0042",
          companyId: "co-amphibian",
          prefilledFields: ["industryLabel"],
        }),
        { status: 201 }
      );
    }) as typeof fetch;

    const response = await POST(postRequest({ assessmentId }, adminHeaders));
    const body = (await response.json()) as {
      ok: boolean;
      platformId?: string;
      companyId?: string;
      status?: string;
      prefilledFields?: string[];
    };
    assert.equal(response.status, 200);
    assert.equal(body.ok, true);
    assert.equal(body.platformId, "C-0042");
    assert.equal(body.companyId, "co-amphibian");
    assert.equal(body.status, "created");
    assert.ok(body.prefilledFields?.includes("intake"));
    assert.ok(body.prefilledFields?.includes("assessment"));
    assert.equal(seenBody?.idempotencyKey, assessmentId);
    const company = seenBody?.company as { name?: string } | undefined;
    assert.equal(company?.name ?? "", "Amphibian LLC");
    assert.equal(seenBody?.ownerEmail, "jordan@example.com");
    assert.ok(!JSON.stringify(seenBody).includes(":null"));

    const saved = await getConsultStore().getByAssessmentId(assessmentId);
    assert.equal(saved?.platformId, "C-0042");
    assert.equal(saved?.platformSyncStatus, "created");

    const submission = await readAssessmentSubmission(assessmentId);
    assert.ok(submission?.payload.results);
  });

  it("approves older intake-only leads without assessment_submissions", async () => {
    process.env.COMMAND_CENTER_BASE_URL = "https://command.example.test";
    process.env.PLATFORM_API_SECRET = "platform-secret";
    await seedConsultWithIntake();
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({ platformId: "C-0099", companyId: "co-intake-only" }),
        { status: 200 }
      )) as typeof fetch;

    const response = await POST(
      postRequest({ assessmentId, companyName: "Fallback Name" }, adminHeaders)
    );
    const body = (await response.json()) as { ok: boolean; status?: string; platformId?: string };
    assert.equal(body.ok, true);
    assert.equal(body.status, "created");
    assert.equal(body.platformId, "C-0099");
  });

  it("stores pending when Command Center is not configured and retries safely", async () => {
    delete process.env.COMMAND_CENTER_BASE_URL;
    delete process.env.PLATFORM_API_SECRET;
    await seedConsultWithIntake();
  let fetchCalls = 0;
  globalThis.fetch = (async () => {
    fetchCalls += 1;
    return new Response(JSON.stringify({ platformId: "C-0001", companyId: "co-x" }), {
      status: 200,
    });
  }) as typeof fetch;

    const first = await POST(postRequest({ assessmentId }, adminHeaders));
    const firstBody = (await first.json()) as { status?: string; message?: string };
    assert.equal(firstBody.status, "pending");
    assert.match(firstBody.message ?? "", /not configured/i);
    assert.equal(fetchCalls, 0);

    process.env.COMMAND_CENTER_BASE_URL = "https://command.example.test";
    process.env.PLATFORM_API_SECRET = "platform-secret";
    const second = await POST(postRequest({ assessmentId }, adminHeaders));
    const secondBody = (await second.json()) as { status?: string; platformId?: string };
    assert.equal(secondBody.status, "created");
    assert.equal(secondBody.platformId, "C-0001");
    assert.equal(fetchCalls, 1);
  });

  it("returns the same platformId on idempotent re-approve", async () => {
    await seedConsultWithIntake();
    await getConsultStore().savePlatformSync(assessmentId, {
      platformId: "C-0077",
      approvedAt: new Date().toISOString(),
      platformSyncStatus: "created",
      platformSyncError: null,
    });
    let fetchCalls = 0;
    globalThis.fetch = (async () => {
      fetchCalls += 1;
      return new Response(JSON.stringify({ platformId: "C-NEW", companyId: "co-new" }), {
        status: 200,
      });
    }) as typeof fetch;

    const response = await POST(postRequest({ assessmentId }, adminHeaders));
    const body = (await response.json()) as { platformId?: string; status?: string };
    assert.equal(body.platformId, "C-0077");
    assert.equal(body.status, "created");
    assert.equal(fetchCalls, 0);
  });

  it("returns 404 when no consult row exists for the lead", async () => {
    const response = await POST(
      postRequest({ assessmentId: "assessment-not-found9" }, adminHeaders)
    );
    assert.equal(response.status, 404);
  });

  it("GET returns stored approve status for the sheet", async () => {
    await seedConsultWithIntake();
    await getConsultStore().savePlatformSync(assessmentId, {
      platformId: "C-0100",
      approvedAt: new Date().toISOString(),
      platformSyncStatus: "created",
      platformSyncError: null,
    });
    const response = await GET(getRequest(`assessmentId=${assessmentId}`, adminHeaders));
    const body = (await response.json()) as { ok: boolean; platformId?: string; status?: string };
    assert.equal(body.ok, true);
    assert.equal(body.platformId, "C-0100");
    assert.equal(body.status, "created");
  });
});