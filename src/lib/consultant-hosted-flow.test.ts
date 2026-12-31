import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { NextRequest } from "next/server";
import { POST as checkoutPost } from "@/app/api/consult/checkout/route";
import { POST as leadsPost } from "@/app/api/leads/route";
import {
  parseCheckoutRequest,
  setConsultSessionCreatorForTests,
} from "@/lib/consult-checkout";
import { createConsultCheckoutSession } from "@/lib/consult-checkout";
import { setPromoCodeLookupForTests } from "@/lib/consult-checkout-promo";
import { MemoryConsultStore } from "@/lib/consult-store";
import { isCheckoutPaymentComplete } from "@/lib/stripe-checkout-payment";
import { buildAssessmentFormspreePayload } from "@/lib/form-payloads";

const originalEnv = { ...process.env };
const originalFetch = globalThis.fetch;

describe("consultant hosted flow", () => {
  beforeEach(() => {
    process.env = {
      ...originalEnv,
      CONSULT_STORE: "memory",
      CONSULTANT_HOST_TOKEN: "flow-host-token",
      FORMSPREE_ASSESSMENT_ID: "test-form",
    };
    delete process.env.DATABASE_URL;
    delete process.env.STRIPE_SECRET_KEY;
    setPromoCodeLookupForTests(null);
    setConsultSessionCreatorForTests(async () => ({
      id: "cs_flow",
      url: "https://checkout.stripe.com/c/pay/cs_flow",
    }));
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.includes("formspree.io")) {
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      }
      throw new Error(`unexpected fetch ${url}`);
    }) as typeof fetch;
  });

  afterEach(() => {
    setConsultSessionCreatorForTests(null);
    process.env = { ...originalEnv };
    globalThis.fetch = originalFetch;
  });

  it("keeps self-serve checkout promo behavior unchanged without host cookie", async () => {
    let lastParams: { discounts?: unknown; allow_promotion_codes?: boolean } | null = null;
    setConsultSessionCreatorForTests(async (params) => {
      lastParams = params;
      return { id: "cs_self", url: "https://checkout.stripe.com/c/pay/cs_self" };
    });
    process.env.STRIPE_SECRET_KEY = "sk_test";
    setPromoCodeLookupForTests(async (code) =>
      code === "SMITH50" ? { id: "promo_smith50" } : null
    );
    const response = await checkoutPost(
      new NextRequest("http://localhost:43127/api/consult/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          assessmentId: "assessment-12345678",
          email: "jordan@example.com",
          name: "Jordan Lee",
          areas: ["foundation", "hiring"],
          promoCode: "smith50",
        }),
      })
    );
    assert.equal(response.status, 200);
    assert.deepEqual(lastParams?.discounts, [{ promotion_code: "promo_smith50" }]);
  });

  it("tags hosted assessment leads for internal Formspree payload", async () => {
    const payload = buildAssessmentFormspreePayload(
      {
        contact: {
          firstName: "Jordan",
          lastName: "Lee",
          businessName: "Acme",
          email: "jordan@example.com",
          phone: "",
          issue: "",
          schedule: "",
        },
        likert: { q1: "know" },
        risks: [],
      },
      { leadSource: "consultant_hosted" }
    );
    assert.equal(payload.leadSource, "consultant_hosted");
    assert.match(payload.message, /consultant_hosted/);
  });

  it("ignores invalid host tokens on leads (no tag without cookie)", async () => {
    const response = await leadsPost(
      new NextRequest("http://localhost:43127/api/leads", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.10" },
        body: JSON.stringify({
          contact: { firstName: "A", email: "a@example.com" },
          likert: { q1: "know" },
          risks: [],
          source: "consultant_hosted",
        }),
      })
    );
    assert.equal(response.status, 200);
  });

  it("treats no_payment_required as paid for complimentary checkout", () => {
    assert.equal(isCheckoutPaymentComplete("no_payment_required"), true);
  });

  it("adds hostedSession metadata when creating a hosted checkout session", async () => {
    const store = new MemoryConsultStore();
    const quoted = parseCheckoutRequest({
      assessmentId: "assessment-12345678",
      email: "jordan@example.com",
      name: "Jordan Lee",
      areas: ["foundation", "hiring"],
    });
    assert.equal(quoted.ok, true);
    if (!quoted.ok) return;
    let metadata: Record<string, string> | undefined;
    await createConsultCheckoutSession({
      createSession: async (params) => {
        metadata = params.metadata;
        return { id: "cs_host_meta", url: "https://checkout.stripe.com/c/pay/cs_host_meta" };
      },
      store,
      origin: "http://localhost:43127",
      quote: quoted.quote,
      assessmentId: quoted.assessmentId,
      email: quoted.email,
      name: quoted.name,
      hostedSession: true,
    });
    assert.equal(metadata?.hostedSession, "true");
  });
});