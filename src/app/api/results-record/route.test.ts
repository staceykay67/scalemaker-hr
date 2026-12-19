import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/results-record/route";
import {
  readAssessmentSubmission,
  resetAssessmentSubmissionsStoreForTests,
  setAssessmentSubmissionsStoreForTests,
  type AssessmentSubmissionsStore,
} from "@/lib/assessment-submissions-store";
import { readResultsRecord, resetResultsRecordForTests } from "@/lib/results-record";
import { emptySystemsAnswers } from "@/lib/systems-data";

const originalEnv = { ...process.env };

function post(body: Record<string, unknown>) {
  return new NextRequest("http://localhost/api/results-record", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

async function waitForSubmission(submissionId: string) {
  for (let i = 0; i < 40; i += 1) {
    const row = await readAssessmentSubmission(submissionId);
    if (row?.payload.results) return row;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  return readAssessmentSubmission(submissionId);
}

describe("/api/results-record assessment_submissions sync", () => {
  beforeEach(() => {
    delete process.env.DATABASE_URL;
    process.env.CONSULT_STORE = "memory";
    resetAssessmentSubmissionsStoreForTests();
    resetResultsRecordForTests();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    resetAssessmentSubmissionsStoreForTests();
    resetResultsRecordForTests();
  });

  it("merges priorities and systems into payload.results on an existing row", async () => {
    const submissionId = "flow-merge-01";
    const { saveAssessmentSubmission } = await import("@/lib/assessment-submissions-store");
    await saveAssessmentSubmission({
      contact: {
        firstName: "Jordan",
        lastName: "Lee",
        businessName: "Amphibian",
        email: "jordan@example.com",
        phone: "",
        issue: "",
        schedule: "",
      },
      submissionId,
      likert: { q1: "agree" },
    });

    const response = await POST(
      post({
        submissionId,
        priorities: {
          outcomes: ["Hiring"],
          outcomeOther: "",
          timeline: "3-6 months",
          interest: "Consulting",
        },
        systems: {
          ...emptySystemsAnswers(),
          monthlySpend: "Under $250",
        },
      })
    );
    assert.equal(response.status, 200);

    const stored = await waitForSubmission(submissionId);
    assert.ok(stored?.payload.results?.priorities);
    assert.deepEqual(stored.payload.results?.priorities?.outcomes, ["Hiring"]);
    assert.equal(stored.payload.results?.priorities?.timeline, "3-6 months");
    assert.ok(stored.payload.results?.systems);
    assert.equal(stored.payload.likert?.q1, "agree");

    const redis = await readResultsRecord(submissionId);
    assert.ok(redis?.priorities);
    assert.ok(redis?.systems);
  });

  it("creates a submission row when only results-record has run", async () => {
    const submissionId = "flow-results-01";
    const response = await POST(
      post({
        submissionId,
        priorities: {
          outcomes: ["Retention"],
          outcomeOther: "",
          timeline: "ASAP",
        },
      })
    );
    assert.equal(response.status, 200);
    const stored = await waitForSubmission(submissionId);
    assert.ok(stored);
    assert.equal(stored.payload.results?.priorities?.outcomes[0], "Retention");
  });

  it("returns ok when Postgres sync fails in the background", async () => {
    const throwing: AssessmentSubmissionsStore = {
      async upsertFromLead() {
        return "x";
      },
      async mergeResults() {
        throw new Error("disk full");
      },
      async getBySubmissionId() {
        return null;
      },
    };
    setAssessmentSubmissionsStoreForTests(throwing);
    const response = await POST(
      post({
        submissionId: "flow-fail-01",
        priorities: {
          outcomes: ["Compliance"],
          outcomeOther: "",
          timeline: "Later",
        },
      })
    );
    assert.equal(response.status, 200);
    const body = (await response.json()) as { ok?: boolean };
    assert.equal(body.ok, true);
  });
});