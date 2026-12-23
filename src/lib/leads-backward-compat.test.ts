import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/leads/route";
import { resetRateLimitStoresForTests } from "@/lib/assessment-rate-limit";

const original = { ...process.env };

describe("/api/leads backward compatibility", () => {
  afterEach(() => {
    process.env = { ...original };
    resetRateLimitStoresForTests();
  });

  it("accepts legacy assessment payloads without new optional fields", async () => {
    process.env.FORMSPREE_ASSESSMENT_ID = "test-assessment-form";
    process.env.ASSESSMENT_RATE_LIMIT_STORE = "memory";

    const submissions: string[] = [];
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async (input, init) => {
      if (String(input).includes("formspree")) {
        submissions.push(String(init?.body ?? ""));
        return new Response("{}", { status: 200 });
      }
      return originalFetch(input, init);
    };

    const response = await POST(
      new NextRequest("http://localhost/api/leads", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-for": "198.51.100.5",
        },
        body: JSON.stringify({
          contact: {
            firstName: "Jordan",
            lastName: "Lee",
            email: "jordan@example.com",
            businessName: "Example LLC",
          },
          likert: {},
        }),
      })
    );

    globalThis.fetch = originalFetch;
    assert.equal(response.status, 200);
    assert.equal(submissions.length, 1);
    assert.match(submissions[0], /jordan@example.com/);
    assert.doesNotMatch(submissions[0], /employeeBand/);
  });

  it("includes optional employeeBand and topic when provided", async () => {
    process.env.FORMSPREE_ASSESSMENT_ID = "test-assessment-form";
    process.env.ASSESSMENT_RATE_LIMIT_STORE = "memory";

    const submissions: string[] = [];
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async (input, init) => {
      if (String(input).includes("formspree")) {
        submissions.push(String(init?.body ?? ""));
        return new Response("{}", { status: 200 });
      }
      return originalFetch(input, init);
    };

    const response = await POST(
      new NextRequest("http://localhost/api/leads", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-for": "198.51.100.6",
        },
        body: JSON.stringify({
          contact: {
            firstName: "Jordan",
            email: "jordan@example.com",
          },
          employeeBand: "25 to 49",
          topic: "audit",
          likert: {},
        }),
      })
    );

    globalThis.fetch = originalFetch;
    assert.equal(response.status, 200);
    assert.match(submissions[0], /employeeBand/);
    assert.match(submissions[0], /Comprehensive HR Audit/);
  });
});