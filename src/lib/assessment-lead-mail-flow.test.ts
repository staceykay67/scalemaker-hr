import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { NextRequest } from "next/server";
import { POST as postLead } from "@/app/api/leads/route";
import { POST as postResultsRecord } from "@/app/api/results-record/route";
import { POST as postIntake } from "@/app/api/consult/intake/route";
import { sampleIntake } from "@/lib/consult-intake";
import { emptySystemsAnswers } from "@/lib/systems-data";
import { resetResultsRecordForTests } from "@/lib/results-record";
import { getConsultStore, resetConsultStoreForTests } from "@/lib/consult-store";
import { setPublicPageLookupForTests } from "@/lib/public-page";

const originalEnv = { ...process.env };
const originalFetch = globalThis.fetch;
const assessmentId = "a49b0c58-test-flow";

function leadRequest(body: unknown) {
  return new NextRequest("http://localhost:43127/api/leads", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-forwarded-for": "198.51.100.77",
    },
    body: JSON.stringify(body),
  });
}

function intakeRequest(body: unknown) {
  return new NextRequest("http://localhost:43127/api/consult/intake", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

function resultsRecordRequest(body: unknown) {
  return new NextRequest("http://localhost:43127/api/results-record", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("assessment lead mail flow", () => {
  beforeEach(() => {
    process.env.CONSULT_STORE = "memory";
    delete process.env.DATABASE_URL;
    delete process.env.KV_REST_API_URL;
    delete process.env.KV_REST_API_TOKEN;
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    process.env.ASSESSMENT_RATE_LIMIT_STORE = "memory";
    process.env.ASSESSMENT_RATE_LIMIT_MAX = "10";
    process.env.FORMSPREE_ASSESSMENT_ID = "test-assessment-form";
    process.env.RESEND_API_KEY = "test-resend-key";
    resetConsultStoreForTests();
    resetResultsRecordForTests();
    setPublicPageLookupForTests(async () => ["198.51.100.77"]);
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    globalThis.fetch = originalFetch;
    setPublicPageLookupForTests(null);
  });

  it("uses one Formspree post and two Resend business-profile emails per full run", async () => {
    let formspreeCalls = 0;
    const resendMessages: Array<{ subject: string; to: unknown }> = [];
    globalThis.fetch = (async (url: string | URL, init?: RequestInit) => {
      const href = String(url);
      if (href.includes("formspree.io")) {
        formspreeCalls += 1;
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      }
      if (href.includes("api.resend.com")) {
        const body = JSON.parse(String(init?.body)) as { subject?: string; to?: unknown };
        resendMessages.push({ subject: body.subject ?? "", to: body.to });
        return new Response(JSON.stringify({ id: "email_test" }), { status: 200 });
      }
      return originalFetch(url, init);
    }) as typeof fetch;

    const leadBody = {
      contact: {
        firstName: "Sam",
        lastName: "Sample",
        businessName: "Sample Co",
        email: "sam@example.com",
        phone: "555-0100",
        issue: "",
        schedule: "",
      },
      profile: { employees: "25-50" },
      likert: Object.fromEntries(
        Array.from({ length: 18 }, (_, index) => [`q${index + 7}`, "agree"])
      ),
      risks: [],
      impact: {},
      outcomes: [],
      outcomeOther: "",
      timeline: "",
      completedAt: new Date().toISOString(),
      submissionId: assessmentId,
    };

    const leadResponse = await postLead(leadRequest(leadBody));
    assert.equal(leadResponse.status, 200);
    assert.equal(formspreeCalls, 1);

    const systems = emptySystemsAnswers();
    systems.tools.hris = ["BambooHR"];
    const systemsResponse = await postResultsRecord(
      resultsRecordRequest({ submissionId: assessmentId, systems })
    );
    assert.equal(systemsResponse.status, 200);

    const prioritiesResponse = await postResultsRecord(
      resultsRecordRequest({
        submissionId: assessmentId,
        priorities: {
          outcomes: ["Reduce turnover"],
          outcomeOther: "",
          timeline: "Within 3 months",
          interest: "consulting",
        },
      })
    );
    assert.equal(prioritiesResponse.status, 200);
    assert.equal(formspreeCalls, 1);

    await getConsultStore().markPaid({
      assessmentId,
      email: "sam@example.com",
      customerName: "Sam Sample",
      stripeSessionId: "cs_test_flow",
    });

    const intake = sampleIntake({ legalName: "Sample Co" });
    const firstIntake = await postIntake(intakeRequest({ assessmentId, intake }));
    assert.equal(firstIntake.status, 200);
    assert.equal(formspreeCalls, 1);
    assert.equal(resendMessages.length, 1);
    assert.equal(
      resendMessages[0].subject,
      `[${assessmentId}] Business profile: Sample Co`
    );

    await getConsultStore().bookConsult({
      assessmentId,
      bookingStart: "2026-01-08T17:00:00.000Z",
      bookingEventId: "evt_flow",
    });

    const updateIntake = await postIntake(
      intakeRequest({
        assessmentId,
        intake: sampleIntake({ legalName: "Sample Co", headcountFullTime: "22" }),
      })
    );
    assert.equal(updateIntake.status, 200);
    assert.equal(formspreeCalls, 1);
    assert.equal(resendMessages.length, 2);
    assert.equal(
      resendMessages[1].subject,
      `[${assessmentId}] Business profile (updated): Sample Co`
    );
  });
});