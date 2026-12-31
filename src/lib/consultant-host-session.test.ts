import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  CONSULTANT_HOST_COOKIE,
  issueConsultantHostCookieValue,
  validateConsultantHostToken,
  verifyConsultantHostCookieValue,
} from "@/lib/consultant-host-session";

describe("consultant host session", () => {
  const env = {
    CONSULTANT_HOST_TOKEN: "host-secret-token-value",
    NODE_ENV: "test",
  };

  it("validates the host token with constant-time compare semantics", () => {
    assert.equal(validateConsultantHostToken("host-secret-token-value", env), true);
    assert.equal(validateConsultantHostToken("wrong", env), false);
    assert.equal(validateConsultantHostToken("host-secret-token-value", {}), false);
  });

  it("issues and verifies a signed host cookie", () => {
    const value = issueConsultantHostCookieValue(env, Date.now());
    assert.equal(verifyConsultantHostCookieValue(value, env), true);
    assert.equal(verifyConsultantHostCookieValue("tampered.sig", env), false);
  });

  it("exposes cookie name for routes", () => {
    assert.equal(CONSULTANT_HOST_COOKIE, "smhr_consultant_host");
  });
});