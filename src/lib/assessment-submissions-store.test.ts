import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import type { AssessmentLeadInput } from "@/lib/form-payloads";
import {
  mergeAssessmentSubmissionSource,
  readAssessmentSubmission,
  resetAssessmentSubmissionsStoreForTests,
  saveAssessmentSubmission,
  saveAssessmentSubmissionResults,
  setAssessmentSubmissionsStoreForTests,
  type AssessmentSubmissionsStore,
} from "@/lib/assessment-submissions-store";
import { emptySystemsAnswers } from "@/lib/systems-data";
import { consultStoreUsesMemory } from "@/lib/consult-store";

const originalEnv = { ...process.env };

function sampleLead(overrides?: Partial<AssessmentLeadInput>): AssessmentLeadInput {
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
    likert: { q1: "agree" },
    submissionId: "sub-test-001",
    ...overrides,
  };
}

describe("assessment submissions store", () => {
  afterEach(() => {
    process.env = { ...originalEnv };
    resetAssessmentSubmissionsStoreForTests();
  });

  it("saves a lead payload in memory mode", async () => {
    delete process.env.DATABASE_URL;
    process.env.CONSULT_STORE = "memory";
    const lead = sampleLead();
    await saveAssessmentSubmission(lead);
    const row = await readAssessmentSubmission("sub-test-001");
    assert.ok(row);
    assert.equal(row.businessName, "Amphibian");
    assert.equal(row.workEmail, "jordan@example.com");
    assert.equal(row.payload.contact.firstName, "Jordan");
    assert.equal(row.source, "website");
  });

  it("updates last contact time and payload on repeat submission", async () => {
    delete process.env.DATABASE_URL;
    process.env.CONSULT_STORE = "memory";
    await saveAssessmentSubmission(sampleLead({ likert: { q1: "neutral" } }));
    const first = await readAssessmentSubmission("sub-test-001");
    assert.ok(first);
    await new Promise((resolve) => setTimeout(resolve, 5));
    await saveAssessmentSubmission(sampleLead({ likert: { q1: "strongly_agree" } }));
    const second = await readAssessmentSubmission("sub-test-001");
    assert.ok(second);
    assert.equal(second.payload.likert?.q1, "strongly_agree");
    assert.equal(second.createdAt, first.createdAt);
    assert.ok(second.lastContactAt >= first.lastContactAt);
  });

  it("logs storage failures without PII and does not throw", async () => {
    const throwing: AssessmentSubmissionsStore = {
      async upsertFromLead() {
        throw new Error("jordan@example.com should not appear");
      },
      async mergeResults() {
        throw new Error("merge failed");
      },
      async getBySubmissionId() {
        return null;
      },
    };
    setAssessmentSubmissionsStoreForTests(throwing);
    const logged: string[] = [];
    const previous = console.warn;
    console.warn = ((message: unknown, extra?: unknown) => {
      logged.push([message, extra].filter((part) => part != null).join(" "));
    }) as typeof console.warn;
    try {
      await saveAssessmentSubmission(sampleLead());
    } finally {
      console.warn = previous;
    }
    const text = logged.join("\n");
    assert.match(text, /assessment submission store failed/);
    assert.equal(text.includes("jordan@example.com"), false);
    assert.equal(text.includes("Amphibian"), false);
  });

  it("falls back to memory when DATABASE_URL is unset", () => {
    delete process.env.DATABASE_URL;
    delete process.env.CONSULT_STORE;
    assert.equal(consultStoreUsesMemory(), true);
  });

  it("merges results priorities and systems under payload.results", async () => {
    delete process.env.DATABASE_URL;
    process.env.CONSULT_STORE = "memory";
    await saveAssessmentSubmission(sampleLead());
    await saveAssessmentSubmissionResults("sub-test-001", {
      priorities: {
        outcomes: ["Growth"],
        outcomeOther: "",
        timeline: "6-12 months",
        interest: "HRis",
      },
      systems: { ...emptySystemsAnswers(), backup: "Yes" },
    });
    const row = await readAssessmentSubmission("sub-test-001");
    assert.ok(row?.payload.results?.priorities);
    assert.equal(row.payload.results?.priorities?.interest, "HRis");
    assert.equal(row.payload.results?.systems?.backup, "Yes");
  });

  it("does not downgrade source from referral to website on repeat lead save", async () => {
    delete process.env.DATABASE_URL;
    process.env.CONSULT_STORE = "memory";
    const { getAssessmentSubmissionsStore } = await import("@/lib/assessment-submissions-store");
    const store = getAssessmentSubmissionsStore();
    await store.upsertFromLead(sampleLead(), "referral");
    await store.upsertFromLead(sampleLead(), "website");
    const row = await readAssessmentSubmission("sub-test-001");
    assert.equal(row?.source, "referral");
  });

  it("allows source to move from website to referral", async () => {
    delete process.env.DATABASE_URL;
    process.env.CONSULT_STORE = "memory";
    const { getAssessmentSubmissionsStore } = await import("@/lib/assessment-submissions-store");
    const store = getAssessmentSubmissionsStore();
    await store.upsertFromLead(sampleLead(), "website");
    await store.upsertFromLead(sampleLead(), "referral");
    const row = await readAssessmentSubmission("sub-test-001");
    assert.equal(row?.source, "referral");
  });

  it("mergeAssessmentSubmissionSource keeps referral when incoming is website", () => {
    assert.equal(mergeAssessmentSubmissionSource("referral", "website"), "referral");
    assert.equal(mergeAssessmentSubmissionSource("website", "referral"), "referral");
  });

  it("mergeAssessmentSubmissionSource keeps consultant_hosted when not referral", () => {
    assert.equal(mergeAssessmentSubmissionSource("website", "consultant_hosted"), "consultant_hosted");
    assert.equal(mergeAssessmentSubmissionSource("consultant_hosted", "website"), "consultant_hosted");
    assert.equal(mergeAssessmentSubmissionSource("referral", "consultant_hosted"), "referral");
  });

  it("generates a submission id when the lead omits one", async () => {
    delete process.env.DATABASE_URL;
    process.env.CONSULT_STORE = "memory";
    const lead = sampleLead({ submissionId: null });
    const { getAssessmentSubmissionsStore } = await import("@/lib/assessment-submissions-store");
    const id = await getAssessmentSubmissionsStore().upsertFromLead(lead);
    assert.ok(id.length > 0);
    const row = await readAssessmentSubmission(id);
    assert.ok(row);
    assert.equal(row.submissionId, id);
  });
});