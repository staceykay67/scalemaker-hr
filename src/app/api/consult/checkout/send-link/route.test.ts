import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/consult/checkout/send-link/route";
import { setConsultSendLinkResendForTests } from "@/lib/consultant-host-send-link-mail";
import {
  CONSULTANT_HOST_COOKIE,
  issueConsultantHostCookieValue,
} from "@/lib/consultant-host-session";
import { setConsultSessionCreatorForTests } from "@/lib/consult-checkout";
import { resetConsultStoreForTests } from "@/lib/consult-store";
import { resetSendLinkRateLimitForTests } from "@/lib/consultant-host-send-rate-limit";

const originalEnv = { ...process.env };
let emails: string[] = [];

function hostRequest(body: unknown) {
  const cookie = issueConsultantHostCookieValue({
    CONSULTANT_HOST_TOKEN: "test-host-token",
    NODE_ENV: "test",
  });
  return new NextRequest("http://localhost:43127/api/consult/checkout/send-link", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      cookie: `${CONSULTANT_HOST_COOKIE}=${cookie}`,
    },
    body: JSON.stringify(body),
  });
}

describe("POST /api/consult/checkout/send-link", () => {
  beforeEach(() => {
    process.env = { ...originalEnv, CONSULT_STORE: "memory", CONSULTANT_HOST_TOKEN: "test-host-token" };
    delete process.env.DATABASE_URL;
    delete process.env.STRIPE_SECRET_KEY;
    delete process.env.CONSULTANT_LINK_COPY_TO;
    resetConsultStoreForTests();
    resetSendLinkRateLimitForTests();
    emails = [];
    setConsultSessionCreatorForTests(async (params) => {
      if (params.metadata?.hostedSession !== "true") {
        throw new Error("expected hosted metadata");
      }
      return { id: "cs_send_link", url: "https://checkout.stripe.com/c/pay/cs_send_link" };
    });
    setConsultSendLinkResendForTests(async (message) => {
      emails.push(message.to.join(","));
      return { ok: true };
    });
  });

  afterEach(() => {
    setConsultSessionCreatorForTests(null);
    setConsultSendLinkResendForTests(null);
    process.env = { ...originalEnv };
  });

  it("requires a host session", async () => {
    const response = await POST(
      new NextRequest("http://localhost:43127/api/consult/checkout/send-link", {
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
    assert.equal(response.status, 403);
  });

  it("creates checkout, emails the client, and omits copy when env unset", async () => {
    const response = await POST(
      hostRequest({
        assessmentId: "assessment-12345678",
        email: "jordan@example.com",
        name: "Jordan Lee",
        areas: ["foundation", "hiring"],
        hostDiscount: { mode: "full" },
      })
    );
    const body = (await response.json()) as { ok?: boolean; sentTo?: string };
    assert.equal(response.status, 200);
    assert.equal(body.ok, true);
    assert.equal(body.sentTo, "jordan@example.com");
    assert.deepEqual(emails, ["jordan@example.com"]);
  });

  it("sends a copy when CONSULTANT_LINK_COPY_TO is set", async () => {
    process.env.CONSULTANT_LINK_COPY_TO = "team@scalemakerhr.com";
    const response = await POST(
      hostRequest({
        assessmentId: "assessment-12345678",
        email: "jordan@example.com",
        name: "Jordan Lee",
        areas: ["foundation", "hiring"],
        hostDiscount: { mode: "full" },
      })
    );
    assert.equal(response.status, 200);
    assert.deepEqual(emails, ["jordan@example.com", "team@scalemakerhr.com"]);
  });
});