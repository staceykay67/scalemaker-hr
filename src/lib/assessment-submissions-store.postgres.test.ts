import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, before, beforeEach, describe, it } from "node:test";
import { Pool } from "pg";
import { PG_POOL_OPTIONS } from "@/lib/pg-pool";
import { resetAssessmentSubmissionsStoreForTests } from "@/lib/assessment-submissions-store";
import { emptySystemsAnswers } from "@/lib/systems-data";

const TEST_URL =
  process.env.ASSESSMENT_SUBMISSIONS_TEST_DATABASE_URL ??
  "postgresql://scalemaker_test:scalemaker_test@127.0.0.1:5432/scalemaker_assessment_test";

const MIGRATION_SQL = readFileSync(
  join(process.cwd(), "db/migrations/009_assessment_submissions.sql"),
  "utf8"
);

const SUBMISSION_ID = "pg-concurrent-01";

let postgresAvailable = false;
try {
  execSync(
    `PGPASSWORD=scalemaker_test psql -h 127.0.0.1 -U scalemaker_test -d scalemaker_assessment_test -c "SELECT 1"`,
    { stdio: "ignore", timeout: 5000 }
  );
  postgresAvailable = true;
} catch {
  postgresAvailable = false;
}

let adminPool: Pool | null = null;

function sampleLead() {
  return {
    contact: {
      firstName: "Jordan",
      lastName: "Lee",
      businessName: "Amphibian",
      email: "jordan@example.com",
      phone: "",
      issue: "",
      schedule: "",
    },
    likert: { q7: "agree" },
    submissionId: SUBMISSION_ID,
  };
}

async function store() {
  const { getAssessmentSubmissionsStore } = await import("@/lib/assessment-submissions-store");
  return getAssessmentSubmissionsStore();
}

const describePg = (title: string, fn: () => void) => {
  if (!postgresAvailable) {
    describe.skip(title, fn);
    return;
  }
  describe(title, fn);
};

describePg("assessment submissions postgres atomic merge", () => {
  before(async () => {
    try {
      try {
        execSync("sudo -u postgres psql -c \"SELECT 1\"", { stdio: "ignore" });
        execSync(
          'sudo -u postgres psql -c "DO $$ BEGIN CREATE USER scalemaker_test WITH PASSWORD \'scalemaker_test\' SUPERUSER; EXCEPTION WHEN duplicate_object THEN NULL; END $$;"',
          { stdio: "ignore" }
        );
        execSync(
          "sudo -u postgres psql -c \"DROP DATABASE IF EXISTS scalemaker_assessment_test;\" -c \"CREATE DATABASE scalemaker_assessment_test;\"",
          { stdio: "ignore" }
        );
        adminPool = new Pool({ connectionString: TEST_URL, ...PG_POOL_OPTIONS });
        await adminPool.query(MIGRATION_SQL);
      } catch {
        adminPool = new Pool({ connectionString: TEST_URL, ...PG_POOL_OPTIONS });
        await adminPool.query("SELECT 1");
        await adminPool.query(MIGRATION_SQL);
      }
      postgresAvailable = true;
    } catch {
      postgresAvailable = false;
      if (adminPool) await adminPool.end().catch(() => undefined);
      adminPool = null;
    }
  });

  beforeEach(async () => {
    if (!adminPool) return;
    process.env.DATABASE_URL = TEST_URL;
    process.env.CONSULT_STORE = "postgres";
    resetAssessmentSubmissionsStoreForTests();
    await adminPool.query("DELETE FROM assessment_submissions");
  });

  afterEach(() => {
    delete process.env.DATABASE_URL;
    delete process.env.CONSULT_STORE;
    resetAssessmentSubmissionsStoreForTests();
  });

  it("preserves results when a lead upsert runs after priorities and systems", async () => {
    const s = await store();
    await s.mergeResults(SUBMISSION_ID, {
      priorities: {
        outcomes: ["Hiring"],
        outcomeOther: "",
        timeline: "3-6 months",
        interest: "Consulting",
      },
    });
    await s.mergeResults(SUBMISSION_ID, {
      systems: { ...emptySystemsAnswers(), backup: "Yes" },
    });
    await s.upsertFromLead(sampleLead());

    const row = await s.getBySubmissionId(SUBMISSION_ID);
    assert.ok(row);
    assert.equal(row.payload.likert?.q7, "agree");
    assert.deepEqual(row.payload.results?.priorities?.outcomes, ["Hiring"]);
    assert.equal(row.payload.results?.systems?.backup, "Yes");
    assert.equal(row.businessName, "Amphibian");
  });

  it("keeps priorities and systems when lead and results saves interleave", async () => {
    const s = await store();
    const priorities = {
      outcomes: ["Retention"],
      outcomeOther: "",
      timeline: "ASAP",
    };
    const systems = { ...emptySystemsAnswers(), monthlySpend: "Under $250" };

    await Promise.all([
      s.mergeResults(SUBMISSION_ID, { priorities }),
      s.mergeResults(SUBMISSION_ID, { systems }),
      s.upsertFromLead(sampleLead()),
    ]);

    const row = await s.getBySubmissionId(SUBMISSION_ID);
    assert.ok(row);
    assert.deepEqual(row.payload.results?.priorities?.outcomes, ["Retention"]);
    assert.equal(row.payload.results?.systems?.monthlySpend, "Under $250");
    assert.equal(row.payload.likert?.q7, "agree");
  });

  it("does not change source or contact fields on results-only merge", async () => {
    const s = await store();
    await s.upsertFromLead(sampleLead(), "referral");
    await s.mergeResults(SUBMISSION_ID, {
      priorities: {
        outcomes: ["Compliance"],
        outcomeOther: "",
        timeline: "Later",
      },
    });

    const row = await s.getBySubmissionId(SUBMISSION_ID);
    assert.ok(row);
    assert.equal(row.source, "referral");
    assert.equal(row.workEmail, "jordan@example.com");
    assert.deepEqual(row.payload.results?.priorities?.outcomes, ["Compliance"]);
  });
});