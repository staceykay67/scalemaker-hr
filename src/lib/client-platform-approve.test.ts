import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildPlatformProfilePayload, omitNullishDeep } from "@/lib/client-platform-approve";
import { sampleIntake } from "@/lib/consult-intake";
import type { ConsultRecord } from "@/lib/consult-store";
import type { AssessmentSubmissionRecord } from "@/lib/assessment-submissions-store";
import { emptySystemsAnswers } from "@/lib/systems-data";

function minimalConsult(overrides?: Partial<ConsultRecord>): ConsultRecord {
  return {
    assessmentId: "assessment-12345678",
    email: "jordan@example.com",
    customerName: "Jordan Lee",
    groupId: null,
    companyAreasEncoded: null,
    stripeSessionId: "cs_test",
    paidAt: new Date().toISOString(),
    bookingClickedAt: null,
    bookedAt: null,
    bookingStart: null,
    bookingEventId: null,
    prepEventId: null,
    intake: sampleIntake({
      legalName: "Amphibian LLC",
      industry: "Retail",
      statesLocations: "Arizona and Nevada; Two locations",
      headcountFullTime: "12",
      headcountPartTime: "3",
      headcountSeasonal: "0",
    }),
    intakeCompleteAt: null,
    intakeResumeToken: null,
    intakeReminder72hSentAt: null,
    intakeReminder24hSentAt: null,
    planGoogleDocId: null,
    websiteUnreadableUrl: null,
    websiteUnreadableReason: null,
    selectedAreas: [],
    amountCents: 24900,
    platformId: null,
    approvedAt: null,
    platformSyncStatus: null,
    platformSyncError: null,
    commandCenterSyncStatus: null,
    commandCenterSyncError: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

const FORBIDDEN_NULL_KEYS = [
  "websiteAssessmentId",
  "consultAssessmentId",
  "intake",
  "assessment",
  "multiCompany",
] as const;

function assertNoForbiddenNulls(obj: Record<string, unknown>) {
  for (const key of FORBIDDEN_NULL_KEYS) {
    if (key in obj) {
      assert.notEqual(obj[key], null, `expected ${key} not to be null when sent`);
    }
  }
}

function assertPlatformContract(wire: Record<string, unknown>) {
  assert.equal(typeof wire.idempotencyKey, "string");
  assert.equal(typeof wire.source, "string");
  assertNoForbiddenNulls(wire);

  const company = wire.company as Record<string, unknown>;
  assert.ok(company && typeof company === "object");
  assert.equal(typeof company.name, "string");
  assert.ok((company.name as string).length > 0);

  if ("ownerEmail" in wire) {
    assert.equal(typeof wire.ownerEmail, "string");
    assert.ok((wire.ownerEmail as string).includes("@"));
  }

  if ("company" in wire && (wire.company as { states?: unknown }).states !== undefined) {
    const states = (wire.company as { states: unknown }).states;
    assert.ok(Array.isArray(states));
    assert.ok((states as string[]).length > 0);
  }

  if ((wire.company as { headcount?: unknown }).headcount !== undefined) {
    const hc = (wire.company as { headcount: unknown }).headcount;
    assert.equal(typeof hc, "number");
    assert.ok((hc as number) > 0);
  }

  const serialized = JSON.stringify(wire);
  assert.ok(!serialized.includes(":null"), "wire JSON must not contain null values");
}

describe("buildPlatformProfilePayload", () => {
  it("matches Command Center contract for full assessment + intake", () => {
    const submission: AssessmentSubmissionRecord = {
      submissionId: "assessment-12345678",
      payload: {
        contact: {
          firstName: "Jordan",
          lastName: "Lee",
          businessName: "Assessment Name",
          email: "jordan@example.com",
          phone: "",
          issue: "",
          schedule: "",
        },
        results: {
          priorities: { hiring: 0.8 },
          systems: emptySystemsAnswers(),
        },
      },
      businessName: "Assessment Name",
      workEmail: "jordan@example.com",
      source: "website",
      completedAt: null,
      createdAt: new Date().toISOString(),
      lastContactAt: new Date().toISOString(),
    };
    const { body, wireJson, prefilledFields } = buildPlatformProfilePayload({
      consult: minimalConsult(),
      submission,
    });
    assert.equal(body.company.name, "Amphibian LLC");
    assert.equal(body.idempotencyKey, "assessment-12345678");
    assert.equal(body.ownerEmail, "jordan@example.com");
    assert.equal(body.company.headcount, 15);
    assert.equal(body.company.sizeTier, "midsize");
    assert.deepEqual(body.company.states, ["AZ", "NV"]);
    assert.ok(prefilledFields.includes("intake"));
    assert.ok(prefilledFields.includes("assessment"));
    assertPlatformContract(wireJson);
    assert.equal(wireJson.websiteAssessmentId, "assessment-12345678");
    assert.equal(wireJson.consultAssessmentId, "assessment-12345678");
    assert.ok(wireJson.intake);
    assert.ok(wireJson.assessment);
  });

  it("matches Command Center contract for intake-only (no assessment_submissions)", () => {
    const { body, wireJson } = buildPlatformProfilePayload({
      consult: minimalConsult(),
      submission: null,
      companyNameOverride: "Sheet Override",
    });
    assert.equal(body.company.name, "Sheet Override");
    assert.equal("websiteAssessmentId" in wireJson, false);
    assert.equal("assessment" in wireJson, false);
    assert.equal("multiCompany" in wireJson, false);
    assert.equal(wireJson.consultAssessmentId, "assessment-12345678");
    assert.ok(wireJson.intake);
    assertPlatformContract(wireJson);
    assert.equal((wireJson.company as { name: string }).name, "Sheet Override");
    assert.equal((wireJson.company as { headcount: number }).headcount, 15);
    assert.deepEqual((wireJson.company as { states: string[] }).states, ["AZ", "NV"]);
  });
});

describe("omitNullishDeep", () => {
  it("drops null keys before stringify", () => {
    const cleaned = omitNullishDeep({
      a: 1,
      b: null,
      c: undefined,
      nested: { x: null, y: "ok" },
    }) as Record<string, unknown>;
    assert.deepEqual(cleaned, { a: 1, nested: { y: "ok" } });
    assert.ok(!JSON.stringify(cleaned).includes("null"));
  });
});