import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/consult/checkout/route";
import { setConsultSessionCreatorForTests } from "@/lib/consult-checkout";
import { getConsultStore, resetConsultStoreForTests } from "@/lib/consult-store";

const originalEnv = { ...process.env };
const originalFetch = globalThis.fetch;

describe("POST /api/consult/checkout", () => {
  beforeEach(() => {
    process.env.CONSULT_STORE = "memory";
    delete process.env.DATABASE_URL;
    process.env.STRIPE_CONSULT_PRICE_ID = "price_test_consult";
    delete process.env.STRIPE_SECRET_KEY;
    resetConsultStoreForTests();
    setConsultSessionCreatorForTests(async () => ({
      id: "cs_test_route",
      url: "https://checkout.stripe.com/c/pay/cs_test_route",
    }));
    globalThis.fetch = (async () => {
      throw new Error("Stripe should be stubbed");
    }) as typeof fetch;
  });

  afterEach(() => {
    setConsultSessionCreatorForTests(null);
    process.env = { ...originalEnv };
    globalThis.fetch = originalFetch;
  });

  it("returns the mocked Checkout URL and does not call Stripe", async () => {
    const response = await POST(
      new NextRequest("http://localhost:43127/api/consult/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          assessmentId: "assessment-12345678",
          email: "Jordan@Example.com",
          name: "Jordan Lee",
        }),
      })
    );
    const body = (await response.json()) as { ok?: boolean; url?: string };
    assert.equal(response.status, 200);
    assert.equal(body.ok, true);
    assert.equal(body.url, "https://checkout.stripe.com/c/pay/cs_test_route");
    const stored = await getConsultStore().getByAssessmentId("assessment-12345678");
    assert.equal(stored?.email, "jordan@example.com");
    assert.equal(stored?.paidAt, null);
  });

  it("refuses checkout without an assessment id", async () => {
    const response = await POST(
      new NextRequest("http://localhost:43127/api/consult/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ assessmentId: "short", email: "jordan@example.com", name: "Jordan Lee" }),
      })
    );
    assert.equal(response.status, 400);
  });
});
