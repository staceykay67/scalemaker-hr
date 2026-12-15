import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/consult/checkout/route";
import { parseCheckoutRequest, setConsultSessionCreatorForTests } from "@/lib/consult-checkout";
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
          areas: ["foundation", "hiring"],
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
    assert.equal(stored?.amountCents, 24900);
    assert.deepEqual(stored?.selectedAreas, ["foundation", "hiring"]);
  });

  it("rejects a tampered price, too few areas, and too many areas", () => {
    const cheap = parseCheckoutRequest({
      assessmentId: "assessment-12345678",
      email: "jordan@example.com",
      name: "Jordan Lee",
      areas: ["foundation", "hiring", "leadership"],
      amountCents: 100,
    });
    assert.equal(cheap.ok, false);

    const one = parseCheckoutRequest({
      assessmentId: "assessment-12345678",
      email: "jordan@example.com",
      name: "Jordan Lee",
      areas: ["foundation"],
    });
    assert.equal(one.ok, false);

    const five = parseCheckoutRequest({
      assessmentId: "assessment-12345678",
      email: "jordan@example.com",
      name: "Jordan Lee",
      areas: ["foundation", "hiring", "leadership", "performance", "systems"],
    });
    assert.equal(five.ok, false);

    const unknown = parseCheckoutRequest({
      assessmentId: "assessment-12345678",
      email: "jordan@example.com",
      name: "Jordan Lee",
      areas: ["foundation", "not-an-area"],
    });
    assert.equal(unknown.ok, false);
  });

  it("redirects already-paid clients to the site booking page when not booked yet", async () => {
    const store = getConsultStore();
    await store.markPaid({
      assessmentId: "assessment-12345678",
      email: "jordan@example.com",
      customerName: "Jordan Lee",
      stripeSessionId: "cs_paid_existing",
      selectedAreas: ["foundation", "hiring"],
      amountCents: 24900,
    });
    const response = await POST(
      new NextRequest("http://localhost:43127/api/consult/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          assessmentId: "assessment-12345678",
          email: "jordan@example.com",
          name: "Jordan Lee",
          areas: ["foundation", "hiring"],
        }),
      })
    );
    const body = (await response.json()) as { alreadyPaid?: boolean; next?: string };
    assert.equal(body.alreadyPaid, true);
    assert.match(body.next ?? "", /\/assessment\/consult\/book\?session_id=cs_paid_existing/);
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
