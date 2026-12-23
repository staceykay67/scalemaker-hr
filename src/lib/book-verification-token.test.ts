import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  BOOK_VERIFICATION_TTL_MS,
  generateBookVerificationCode,
  issueBookVerificationToken,
  verifyBookVerificationToken,
  type BookVerificationPayload,
} from "@/lib/book-verification-token";

const payload: BookVerificationPayload = {
  name: "Jordan Lee",
  company: "Example LLC",
  email: "jordan@example.com",
  employeeBand: "10 to 24",
  topic: "consultation",
  notes: "",
  slotStart: "2030-06-03T16:00:00.000Z",
  slotEnd: "2030-06-03T16:30:00.000Z",
};

describe("book verification token", () => {
  it("issues and verifies a code within the expiry window", () => {
    const env = { BOOK_VERIFICATION_SECRET: "test-secret" };
    const code = "123456";
    assert.match(generateBookVerificationCode(), /^\d{6}$/);
    const token = issueBookVerificationToken(payload, code, env, Date.now());
    const verified = verifyBookVerificationToken(token, code, env, Date.now());
    assert.equal(verified.ok, true);
    if (verified.ok) {
      assert.equal(verified.payload.email, payload.email);
    }
  });

  it("rejects a wrong or expired code", () => {
    const env = { BOOK_VERIFICATION_SECRET: "test-secret" };
    const token = issueBookVerificationToken(payload, "111111", env, Date.now());
    const wrong = verifyBookVerificationToken(token, "222222", env, Date.now());
    assert.equal(wrong.ok, false);

    const expired = verifyBookVerificationToken(
      token,
      "111111",
      env,
      Date.now() + BOOK_VERIFICATION_TTL_MS + 1
    );
    assert.equal(expired.ok, false);
  });
});