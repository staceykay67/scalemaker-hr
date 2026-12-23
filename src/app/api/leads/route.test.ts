import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { NextRequest } from "next/server";
import { GET, POST } from "@/app/api/leads/route";
import { POST as contactPost } from "@/app/api/contact/route";
import { ASSESSMENT_RATE_LIMITED_CODE } from "@/lib/assessment-rate-limit";
import {
  readAssessmentSubmission,
  resetAssessmentSubmissionsStoreForTests,
  setAssessmentSubmissionsStoreForTests,
  type AssessmentSubmissionsStore,
} from "@/lib/assessment-submissions-store";

const originalEnv = { ...process.env };
const originalFetch = globalThis.fetch;

async function waitForSubmission(submissionId: string) {
  for (let i = 0; i < 40; i += 1) {
    const row = await readAssessmentSubmission(submissionId);
    if (row) return row;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  return null;
}

function leadRequest(ip: string, body?: Record<string, unknown>) {
  return new NextRequest("http://localhost/api/leads", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-forwarded-for": ip,
    },
    body: JSON.stringify(
      body ?? {
        contact: {
          firstName: "Jordan",
          lastName: "Lee",
          businessName: "Example Co",
          email: "jordan@example.com",
        },
      }
    ),
  });
}

function contactRequest(ip: string) {
  return new NextRequest("http://localhost/api/contact", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-forwarded-for": ip,
    },
    body: JSON.stringify({
      name: "Jordan Lee",
      email: "jordan@example.com",
      message: "Can we talk through a hiring issue?",
    }),
  });
}

describe("/api/leads assessment rate limit", () => {
  beforeEach(() => {
    process.env.ASSESSMENT_RATE_LIMIT_STORE = "memory";
    process.env.ASSESSMENT_RATE_LIMIT_MAX = "3";
    process.env.ASSESSMENT_RATE_LIMIT_WINDOW_MS = "600000";
    process.env.FORMSPREE_ASSESSMENT_ID = "test-assessment-form";
    process.env.FORMSPREE_CONTACT_ID = "test-contact-form";
    delete process.env.DATABASE_URL;
    process.env.CONSULT_STORE = "memory";
    resetAssessmentSubmissionsStoreForTests();
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "content-type": "application/json" },
      })) as typeof fetch;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    globalThis.fetch = originalFetch;
    resetAssessmentSubmissionsStoreForTests();
  });

  it("stores the assessment lead after Formspree accepts", async () => {
    const ip = "203.0.113.199";
    const response = await POST(
      leadRequest(ip, {
        contact: {
          firstName: "Jordan",
          lastName: "Lee",
          businessName: "Amphibian",
          email: "jordan@example.com",
        },
        submissionId: "persist-lead-1",
        likert: { q2: "agree" },
      })
    );
    assert.equal(response.status, 200);
    const stored = await waitForSubmission("persist-lead-1");
    assert.ok(stored);
    assert.equal(stored.workEmail, "jordan@example.com");
    assert.equal(stored.payload.likert?.q2, "agree");
  });

  it("does not wait on the database before responding", async () => {
    let release: (() => void) | undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let persisted: Awaited<ReturnType<typeof readAssessmentSubmission>> = null;
    const slow: AssessmentSubmissionsStore = {
      async upsertFromLead(lead) {
        await gate;
        const submissionId = lead.submissionId?.trim() || "persist-slow-1";
        const now = new Date().toISOString();
        persisted = {
          submissionId,
          payload: lead,
          businessName: lead.contact.businessName,
          workEmail: lead.contact.email,
          source: "website",
          completedAt: null,
          createdAt: now,
          lastContactAt: now,
        };
        return submissionId;
      },
      async mergeResults(submissionId) {
        return submissionId;
      },
      async getBySubmissionId(submissionId) {
        return persisted?.submissionId === submissionId ? persisted : null;
      },
    };
    setAssessmentSubmissionsStoreForTests(slow);
    const started = Date.now();
    const response = await POST(
      leadRequest("203.0.113.197", {
        contact: {
          firstName: "Jordan",
          lastName: "Lee",
          businessName: "Amphibian",
          email: "jordan@example.com",
        },
        submissionId: "persist-slow-1",
      })
    );
    assert.equal(response.status, 200);
    assert.ok(Date.now() - started < 200);
    release?.();
    const stored = await waitForSubmission("persist-slow-1");
    assert.ok(stored);
  });

  it("still returns ok when submission storage fails", async () => {
    const throwing: AssessmentSubmissionsStore = {
      async upsertFromLead() {
        throw new Error("store down");
      },
      async mergeResults() {
        throw new Error("store down");
      },
      async getBySubmissionId() {
        return null;
      },
    };
    setAssessmentSubmissionsStoreForTests(throwing);
    const response = await POST(
      leadRequest("203.0.113.198", {
        contact: {
          firstName: "Jordan",
          lastName: "Lee",
          businessName: "Amphibian",
          email: "jordan@example.com",
        },
        submissionId: "persist-fail-1",
      })
    );
    assert.equal(response.status, 200);
    const body = (await response.json()) as { ok?: boolean };
    assert.equal(body.ok, true);
  });

  it("forwards the first three assessment leads from an IP and blocks the fourth", async () => {
    const ip = `198.51.100.${Math.floor(Math.random() * 200) + 1}`;
    let formspreeCalls = 0;
    globalThis.fetch = (async () => {
      formspreeCalls += 1;
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }) as typeof fetch;

    const allowed = [];
    for (let i = 0; i < 3; i += 1) {
      allowed.push(await POST(leadRequest(ip)));
    }
    const blocked = await POST(leadRequest(ip));
    const blockedBody = (await blocked.json()) as {
      code?: string;
      contactPath?: string;
      error?: string;
    };

    assert.deepEqual(
      allowed.map((response) => response.status),
      [200, 200, 200]
    );
    assert.equal(formspreeCalls, 3);
    assert.equal(blocked.status, 429);
    assert.equal(blockedBody.code, ASSESSMENT_RATE_LIMITED_CODE);
    assert.equal(blockedBody.contactPath, "/contact");
    assert.match(String(blockedBody.error), /contact page/i);
    assert.equal(blocked.headers.get("Retry-After") != null, true);
  });

  it("does not call Formspree after the IP is limited", async () => {
    const ip = "203.0.113.200";
    process.env.ASSESSMENT_RATE_LIMIT_MAX = "1";
    let formspreeCalls = 0;
    globalThis.fetch = (async () => {
      formspreeCalls += 1;
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }) as typeof fetch;

    assert.equal((await POST(leadRequest(ip))).status, 200);
    assert.equal((await POST(leadRequest(ip))).status, 429);
    assert.equal(formspreeCalls, 1);
  });

  it("tags an HRis walk-through and rejects a note over 300 characters", async () => {
    const ip = "203.0.113.240";
    const sent: { body?: Record<string, string> } = {};
    globalThis.fetch = (async (_input, init) => {
      sent.body = JSON.parse(String(init?.body)) as Record<string, string>;
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }) as typeof fetch;

    const tagged = await contactPost(
      new NextRequest("http://localhost/api/contact", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-for": ip,
        },
        body: JSON.stringify({
          name: "Jordan Lee",
          email: "jordan@example.com",
          business: "Northwind",
          message: "",
          topic: "hris-pilot",
        }),
      })
    );
    assert.equal(tagged.status, 200);
    assert.equal(sent.body?._subject, "Scalemaker HR website contact: Scalemaker HRis demo");
    assert.equal(sent.body?.topic, "Scalemaker HRis demo");
    assert.equal(sent.body?.business, "Northwind");
    assert.equal(sent.body?.message, "");

    const plain = await contactPost(
      new NextRequest("http://localhost/api/contact", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-for": `${ip}-plain`,
        },
        body: JSON.stringify({
          name: "Jordan Lee",
          email: "jordan@example.com",
          message: "Hello",
        }),
      })
    );
    assert.equal(plain.status, 200);
    assert.equal(sent.body?._subject, "Scalemaker HR website contact");
    assert.equal(sent.body?.topic, undefined);

    const atLimit = await contactPost(
      new NextRequest("http://localhost/api/contact", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-for": `${ip}-limit`,
        },
        body: JSON.stringify({
          name: "Jordan Lee",
          email: "jordan@example.com",
          message: "a".repeat(300),
        }),
      })
    );
    assert.equal(atLimit.status, 200);

    const tooLong = await contactPost(
      new NextRequest("http://localhost/api/contact", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-for": `${ip}-long`,
        },
        body: JSON.stringify({
          name: "Jordan Lee",
          email: "jordan@example.com",
          message: "a".repeat(301),
        }),
      })
    );
    assert.equal(tooLong.status, 400);

    const interests = await contactPost(
      new NextRequest("http://localhost/api/contact", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-for": `${ip}-interests`,
        },
        body: JSON.stringify({
          name: "Jordan Lee",
          email: "jordan@example.com",
          message: "Looking at tools.",
          interest: ["hris", "ats", "timekeeping"],
        }),
      })
    );
    assert.equal(interests.status, 200);
    assert.equal(sent.body?.interest, "Scalemaker HRis, ATS, Time Keeping");

    const legacy = await contactPost(
      new NextRequest("http://localhost/api/contact", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-for": `${ip}-legacy`,
        },
        body: JSON.stringify({
          name: "Jordan Lee",
          email: "jordan@example.com",
          message: "Just consulting.",
          interest: "consulting",
        }),
      })
    );
    assert.equal(legacy.status, 200);
    assert.equal(sent.body?.interest, "Consulting");
  });

  it("does not apply the assessment limit to /api/contact", async () => {
    const ip = "203.0.113.201";
    process.env.ASSESSMENT_RATE_LIMIT_MAX = "1";
    let formspreeCalls = 0;
    globalThis.fetch = (async () => {
      formspreeCalls += 1;
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }) as typeof fetch;

    assert.equal((await POST(leadRequest(ip))).status, 200);
    assert.equal((await POST(leadRequest(ip))).status, 429);
    assert.equal((await contactPost(contactRequest(ip))).status, 200);
    assert.equal((await contactPost(contactRequest(ip))).status, 200);
    assert.equal(formspreeCalls, 3);
  });

  it("does not consume a slot for invalid assessment payloads", async () => {
    const ip = "203.0.113.202";
    process.env.ASSESSMENT_RATE_LIMIT_MAX = "1";

    const invalid = await POST(
      leadRequest(ip, { contact: { firstName: "", email: "" } })
    );
    assert.equal(invalid.status, 400);
    assert.equal((await POST(leadRequest(ip))).status, 200);
  });

  it("forwards HRis interest on the assessment lead", async () => {
    const ip = "203.0.113.210";
    const sent: { body?: Record<string, string> } = {};
    globalThis.fetch = (async (_input, init) => {
      sent.body = JSON.parse(String(init?.body)) as Record<string, string>;
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }) as typeof fetch;

    const response = await POST(
      leadRequest(ip, {
        contact: {
          firstName: "Jordan",
          lastName: "Lee",
          businessName: "Example Co",
          email: "jordan@example.com",
        },
        hrisInterest: true,
      })
    );
    assert.equal(response.status, 200);
    assert.equal(sent.body?.hrisInterest, "Yes");
    assert.match(sent.body?.message ?? "", /HRis interest: Yes/);
  });

  it("forwards a systems block only when the step is enabled", async () => {
    const ip = "203.0.113.221";
    const sent: { body?: Record<string, string> } = {};
    globalThis.fetch = (async (_input, init) => {
      sent.body = JSON.parse(String(init?.body)) as Record<string, string>;
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }) as typeof fetch;
    process.env.VERCEL_ENV = "preview";
    process.env.SYSTEMS_MAP_ENABLED = "true";

    const response = await POST(
      leadRequest(ip, {
        contact: {
          firstName: "Jordan",
          lastName: "Lee",
          businessName: "Example Co",
          email: "jordan@example.com",
        },
        profile: { states: "Arizona" },
        likert: { q8: "agree", q21: "agree" },
        systems: {
          tools: { payroll: ["ADP"], records: ["BambooHR"] },
          monthlySpend: "Under $250",
          adminWho: "Office or operations manager",
          backup: "Yes",
          frustrations: ["Hard to use"],
          hirePlaces: "1",
          sharing: "Some do",
          i9: "In an HR or payroll system",
        },
      })
    );

    assert.equal(response.status, 200);
    assert.match(sent.body?.message ?? "", /Systems map/);
    assert.match(sent.body?.systemsRecommendation ?? "", /HRis|consultant/);
    assert.equal(/savings/i.test(sent.body?.message ?? ""), false);
  });

  it("drops systems answers while the step is off", async () => {
    const ip = "203.0.113.222";
    const sent: { body?: Record<string, string> } = {};
    globalThis.fetch = (async (_input, init) => {
      sent.body = JSON.parse(String(init?.body)) as Record<string, string>;
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }) as typeof fetch;
    process.env.VERCEL_ENV = "preview";
    process.env.SYSTEMS_MAP_ENABLED = "false";

    const response = await POST(
      leadRequest(ip, {
        contact: {
          firstName: "Jordan",
          lastName: "Lee",
          businessName: "Example Co",
          email: "jordan@example.com",
        },
        systems: {
          tools: { payroll: ["ADP"] },
          monthlySpend: "Under $250",
        },
      })
    );

    assert.equal(response.status, 200);
    assert.equal((sent.body?.message ?? "").includes("Systems map"), false);
    assert.equal(sent.body?.systemsScore, undefined);
    assert.equal(sent.body?.systemsRecommendation, undefined);
  });

  it("forwards multi-company group fields when the flag is on", async () => {
    process.env.NEXT_PUBLIC_MULTI_COMPANY = "1";
    const ip = "203.0.113.250";
    const sent: { body?: Record<string, string> } = {};
    globalThis.fetch = (async (_input, init) => {
      sent.body = JSON.parse(String(init?.body)) as Record<string, string>;
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }) as typeof fetch;

    const response = await POST(
      leadRequest(ip, {
        contact: {
          firstName: "Jordan",
          lastName: "Lee",
          businessName: "Example Co",
          email: "jordan@example.com",
        },
        profile: { role: "Owner/Founder", growth: "Unsure", hrOwner: "Owner or founder" },
        multiCompany: {
          runsMultipleCompanies: "yes",
          groupId: "00000000-0000-4000-8000-000000000099",
          companies: [
            {
              companyIndex: 0,
              name: "Alpha LLC",
              industry: "Retail",
              fullTime: "30",
              partTime: "0",
              states: "Arizona",
              locations: "One",
            },
            {
              companyIndex: 1,
              name: "Beta LLC",
              industry: "Retail",
              fullTime: "5",
              partTime: "0",
              states: "Arizona",
              locations: "One",
            },
          ],
          sharing: {
            sharedDecisions: "yes",
            sharedHr: "yes",
            sharedDecisionsCompanyIndexes: [],
            sharedHrCompanyIndexes: [],
            handbookByCompany: { "0": "yes", "1": "yes" },
            payrollByCompany: { "0": "yes", "1": "yes" },
            ownershipByCompany: {},
          },
          tooManyCompanies: false,
        },
      })
    );
    assert.equal(response.status, 200);
    assert.equal(sent.body?.groupId, "00000000-0000-4000-8000-000000000099");
    assert.equal(sent.body?.companyCount, "2");
    assert.match(sent.body?.companyNames ?? "", /Alpha LLC/);
    assert.equal(sent.body?.multiCompanyPlanCount, "1");
  });

  it("reports remaining quota on GET without consuming it", async () => {
    const ip = "203.0.113.203";
    process.env.ASSESSMENT_RATE_LIMIT_MAX = "2";

    const before = await GET(
      new NextRequest("http://localhost/api/leads", {
        headers: { "x-forwarded-for": ip },
      })
    );
    const beforeBody = (await before.json()) as { remaining?: number; limited?: boolean };
    assert.equal(beforeBody.remaining, 2);
    assert.equal(beforeBody.limited, false);

    assert.equal((await POST(leadRequest(ip))).status, 200);

    const after = await GET(
      new NextRequest("http://localhost/api/leads", {
        headers: { "x-forwarded-for": ip },
      })
    );
    const afterBody = (await after.json()) as { remaining?: number; limited?: boolean };
    assert.equal(afterBody.remaining, 1);
    assert.equal(afterBody.limited, false);
  });
});
