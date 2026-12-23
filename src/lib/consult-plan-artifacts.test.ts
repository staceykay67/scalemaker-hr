import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { describe, it } from "node:test";
import { sampleIntake } from "@/lib/consult-intake";
import type { ConsultRecord } from "@/lib/consult-store";
import {
  calendarPlanDocLine,
  consultPlanDocBlocks,
  consultPlanDocHtmlPreview,
} from "@/lib/consult-plan-doc-format";
import { staceyDraftMessage } from "@/lib/plan-mail";

const OUT = "/opt/cursor/artifacts";

const record: ConsultRecord = {
  assessmentId: "assessment-12345678",
  email: "jordan@example.com",
  customerName: "Tester Company",
  groupId: null,
  companyAreasEncoded: null,
  stripeSessionId: "cs_artifact",
  paidAt: "2026-12-04T20:00:00.000Z",
  bookingClickedAt: null,
  bookedAt: "2026-12-04T21:00:00.000Z",
  bookingStart: "2026-12-10T17:00:00.000Z",
  bookingEventId: "evt_mock",
  intake: null,
  intakeCompleteAt: null,
  intakeResumeToken: null,
  intakeReminder72hSentAt: null,
  intakeReminder24hSentAt: null,
  planGoogleDocId: "mock-doc-artifact",
  prepEventId: null,
  websiteUnreadableUrl: null,
  websiteUnreadableReason: null,
  selectedAreas: ["foundation", "leadership"],
  amountCents: 34900,
  platformId: null,
  approvedAt: null,
  platformSyncStatus: null,
  platformSyncError: null,
  commandCenterSyncStatus: null,
  commandCenterSyncError: null,
  createdAt: "2026-12-04T19:00:00.000Z",
  updatedAt: "2026-12-04T21:00:00.000Z",
};

describe("consult plan doc artifacts", () => {
  it("writes example calendar, email, and doc preview artifacts", async () => {
    await mkdir(OUT, { recursive: true });
    const docUrl = "https://docs.google.com/document/d/mock-doc-artifact/edit";
    const calendarDescription = [
      `Assessment ID: ${record.assessmentId}`,
      "Areas: Foundation, Leadership",
      "60-minute walkthrough",
      calendarPlanDocLine(docUrl),
    ]
      .filter(Boolean)
      .join("\n");
    await writeFile(`${OUT}/calendar-event-plan-link.txt`, calendarDescription, "utf8");

    const email = staceyDraftMessage({
      assessmentId: record.assessmentId,
      customerEmail: record.email,
      draft: "Days 1-30\nKickoff and hiring plan.\nDays 31-60\nManager training.\nDays 61-90\nReview metrics.",
      planDocUrl: docUrl,
      stage: "complete",
      companyName: "Tester Company",
      answers: sampleIntake({ legalName: "Tester Company", website: "example.com" }),
    });
    assert.match(email.text, /Plan draft \(internal\):/);
    await writeFile(`${OUT}/stacey-plan-draft-email.txt`, email.text, "utf8");

    const draftBody = [
      "Days 1-30",
      "Confirm priorities and document current hiring steps.",
      "Days 31-60",
      "Train managers on consistent 1:1s.",
      "Days 61-90",
      "Review turnover and update the handbook outline.",
    ].join("\n");
    const blocks = consultPlanDocBlocks({
      record,
      answers: sampleIntake({ legalName: "Tester Company" }),
      draft: draftBody,
      areaNames: ["Foundation", "Leadership"],
    });
    await writeFile(`${OUT}/plan-doc-preview.html`, consultPlanDocHtmlPreview(blocks), "utf8");
  });
});