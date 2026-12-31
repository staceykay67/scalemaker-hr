import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/consult/checkout/finish-complimentary/route";
import {
  CONSULTANT_HOST_COOKIE,
  issueConsultantHostCookieValue,
} from "@/lib/consultant-host-session";
import { setConsultSessionCreatorForTests } from "@/lib/consult-checkout";
import { getConsultStore, resetConsultStoreForTests } from "@/lib/consult-store";

const originalEnv = { ...process.env };

function hostRequest(body: unknown) {
  const cookie = issueConsultantHostCookieValue({
    CONSULTANT_HOST_TOKEN: "test-host-token",
    NODE_ENV: "test",
  });
  return new NextRequest("http://localhost:43127/api/consult/checkout/finish-complimentary", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      cookie: `${CONSULTANT_HOST_COOKIE}=${cookie}`,
    },
    body: JSON.stringify(body),
  });
}

describe("POST /api/consult/checkout/finish-complimentary", () => {
  beforeEach(() => {
    process.env = { ...originalEnv, CONSULT_STORE: "memory", CONSULTANT_HOST_TOKEN: "test-host-token" };
    delete process.env.DATABASE_URL;
    delete process.env.STRIPE_SECRET_KEY;
    resetConsultStoreForTests();
    setConsultSessionCreatorForTests(async () => ({
      id: "cs_finish_comp",
      url: "https://checkout.stripe.com/c/pay/cs_finish_comp",
    }));
  });

  afterEach(() => {
    setConsultSessionCreatorForTests(null);
    process.env = { ...originalEnv };
  });

  it("marks a complimentary hosted order paid without a host session on self-serve", async () => {
    const response = await POST(
      new NextRequest("http://localhost:43127/api/consult/checkout/finish-complimentary", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          assessmentId: "assessment-12345678",
          email: "jordan@example.com",
          name: "Jordan Lee",
          areas: ["foundation", "hiring"],
          hostDiscount: { mode: "complimentary" },
        }),
      })
    );
    assert.equal(response.status, 403);
  });

  it("finishes a complimentary order for a host session", async () => {
    const response = await POST(
      hostRequest({
        assessmentId: "assessment-12345678",
        email: "jordan@example.com",
        name: "Jordan Lee",
        areas: ["foundation", "hiring"],
        hostDiscount: { mode: "complimentary" },
      })
    );
    const body = (await response.json()) as { ok?: boolean; next?: string };
    assert.equal(response.status, 200);
    assert.equal(body.ok, true);
    assert.match(body.next ?? "", /\/assessment\/consult/);
    const stored = await getConsultStore().getByAssessmentId("assessment-12345678");
    assert.ok(stored?.paidAt);
    assert.equal(stored.amountCents, 0);
  });
});