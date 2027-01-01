import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  ASSESSMENT_RESUME_TTL_MS,
  assessmentResumeSigningConfigured,
  assessmentResumeUrl,
  issueAssessmentResumeToken,
  verifyAssessmentResumeToken,
} from "@/lib/assessment-resume-token";

const env = { BOOK_VERIFICATION_SECRET: "resume-test-secret" };

describe("assessment resume token", () => {
  it("issues and verifies a token with BOOK_VERIFICATION_SECRET", () => {
    assert.equal(assessmentResumeSigningConfigured(env), true);
    const token = issueAssessmentResumeToken("sub-abc-123", env, 1_000_000);
    assert.ok(token);
    const verified = verifyAssessmentResumeToken(token!, env, 1_000_000);
    assert.deepEqual(verified, { ok: true, submissionId: "sub-abc-123" });
    assert.equal(
      assessmentResumeUrl("https://scalemakerhr.com", token!),
      `https://scalemakerhr.com/assessment?resume=${encodeURIComponent(token!)}`
    );
  });

  it("rejects tampered tokens", () => {
    const token = issueAssessmentResumeToken("sub-tamper", env, 1_000_000);
    assert.ok(token);
    const parts = token!.split(".");
    const tampered = `${parts[0]}.${parts[1]}x`;
    const verified = verifyAssessmentResumeToken(tampered, env, 1_000_000);
    assert.deepEqual(verified, { ok: false, reason: "invalid" });
  });

  it("rejects expired tokens", () => {
    const token = issueAssessmentResumeToken("sub-expired", env, 1_000_000);
    assert.ok(token);
    const verified = verifyAssessmentResumeToken(
      token!,
      env,
      1_000_000 + ASSESSMENT_RESUME_TTL_MS + 1
    );
    assert.deepEqual(verified, { ok: false, reason: "expired" });
  });

  it("fails closed when no signing secret is configured", () => {
    const bare = {};
    assert.equal(assessmentResumeSigningConfigured(bare), false);
    assert.equal(issueAssessmentResumeToken("sub-none", bare), null);
    assert.deepEqual(verifyAssessmentResumeToken("a.b", bare), {
      ok: false,
      reason: "invalid",
    });
  });

  it("prefers ASSESSMENT_RESUME_SECRET over BOOK_VERIFICATION_SECRET", () => {
    const mixed = {
      BOOK_VERIFICATION_SECRET: "book",
      ASSESSMENT_RESUME_SECRET: "dedicated",
    };
    const token = issueAssessmentResumeToken("sub-dedicated", mixed, 5_000_000);
    assert.ok(token);
    assert.deepEqual(verifyAssessmentResumeToken(token!, mixed, 5_000_000), {
      ok: true,
      submissionId: "sub-dedicated",
    });
    assert.deepEqual(verifyAssessmentResumeToken(token!, { BOOK_VERIFICATION_SECRET: "book" }, 5_000_000), {
      ok: false,
      reason: "invalid",
    });
  });
});