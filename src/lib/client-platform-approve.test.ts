import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildPlatformProfilePayload } from "@/lib/client-platform-approve";
import { sampleIntake } from "@/lib/consult-intake";
import type { ConsultRecord } from "@/lib/consult-store";
import type { AssessmentSubmissionRecord } from "@/lib/assessment-submissions-store";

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
    intake: sampleIntake({ legalName: "Amphibian LLC", industry: "Retail" }),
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
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

describe("buildPlatformProfilePayload", () => {
  it("prefers intake legal name for companyName", () => {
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
      },
      businessName: "Assessment Name",
      workEmail: "jordan@example.com",
      source: "website",
      completedAt: null,
      createdAt: new Date().toISOString(),
      lastContactAt: new Date().toISOString(),
    };
    const { body, prefilledFields } = buildPlatformProfilePayload({
      consult: minimalConsult(),
      submission,
    });
    assert.equal(body.companyName, "Amphibian LLC");
    assert.equal(body.idempotencyKey, "assessment-12345678");
    assert.ok(prefilledFields.includes("intake"));
    assert.ok(prefilledFields.includes("assessment"));
  });

  it("allows intake-only prefill without assessment row", () => {
    const { body } = buildPlatformProfilePayload({
      consult: minimalConsult(),
      submission: null,
      companyNameOverride: "Sheet Override",
    });
    assert.equal(body.companyName, "Sheet Override");
    assert.equal(body.assessment, null);
    assert.equal(body.intake?.legalName, "Amphibian LLC");
  });
});