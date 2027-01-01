import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { NextRequest } from "next/server";
import { GET } from "@/app/api/assessment/resume/route";
import {
  issueAssessmentResumeToken,
  ASSESSMENT_RESUME_TTL_MS,
} from "@/lib/assessment-resume-token";
import {
  resetAssessmentSubmissionsStoreForTests,
  saveAssessmentSubmission,
} from "@/lib/assessment-submissions-store";

const originalEnv = { ...process.env };
const env = { BOOK_VERIFICATION_SECRET: "resume-api-test" };

describe("/api/assessment/resume", () => {
  beforeEach(() => {
    process.env = { ...originalEnv, ...env, CONSULT_STORE: "memory" };
    delete process.env.DATABASE_URL;
    resetAssessmentSubmissionsStoreForTests();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    resetAssessmentSubmissionsStoreForTests();
  });

  it("returns likert, risks, and submissionId for a valid token", async () => {
    await saveAssessmentSubmission({
      contact: {
        firstName: "Jordan",
        lastName: "Lee",
        businessName: "Example Co",
        email: "jordan@example.com",
        phone: "",
        issue: "",
        schedule: "yes",
      },
      submissionId: "sub-resume-001",
      likert: { q1: "agree", q2: "unsure" },
      risks: ["turnover"],
    });

    const token = issueAssessmentResumeToken("sub-resume-001", env)!;
    const response = await GET(
      new NextRequest(`http://localhost/api/assessment/resume?token=${encodeURIComponent(token)}`)
    );
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-store");
    const body = await response.json();
    assert.equal(body.ok, true);
    assert.equal(body.submissionId, "sub-resume-001");
    assert.deepEqual(body.likert, { q1: "agree", q2: "unsure" });
    assert.deepEqual(body.risks, ["turnover"]);
    assert.equal(body.contact, undefined);
  });

  it("returns 410 for an expired token", async () => {
    const issuedAt = Date.now() - ASSESSMENT_RESUME_TTL_MS - 5_000;
    const oldToken = issueAssessmentResumeToken("sub-old", env, issuedAt)!;
    const response = await GET(
      new NextRequest(`http://localhost/api/assessment/resume?token=${encodeURIComponent(oldToken)}`)
    );
    assert.equal(response.status, 410);
  });

  it("returns 400 for an invalid token", async () => {
    const response = await GET(
      new NextRequest("http://localhost/api/assessment/resume?token=not-a-valid-token")
    );
    assert.equal(response.status, 400);
  });
});