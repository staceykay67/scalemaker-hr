import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { decryptSecret, encryptSecret } from "@/lib/google-calendar-crypto";

const original = process.env.GOOGLE_CALENDAR_TOKEN_KEY;

describe("google calendar token crypto", () => {
  afterEach(() => {
    if (original === undefined) delete process.env.GOOGLE_CALENDAR_TOKEN_KEY;
    else process.env.GOOGLE_CALENDAR_TOKEN_KEY = original;
  });

  it("round-trips refresh tokens", () => {
    process.env.GOOGLE_CALENDAR_TOKEN_KEY = "test-key-for-unit-tests-only";
    const encrypted = encryptSecret("refresh-token-value");
    assert.notEqual(encrypted, "refresh-token-value");
    assert.equal(decryptSecret(encrypted), "refresh-token-value");
  });
});