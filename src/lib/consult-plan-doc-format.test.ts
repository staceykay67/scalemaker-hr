import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { sampleIntake } from "@/lib/consult-intake";
import type { ConsultRecord } from "@/lib/consult-store";
import {
  calendarPlanDocLine,
  consultPlanDocBlocks,
  consultPlanDocTitle,
} from "@/lib/consult-plan-doc-format";

function record(partial: Partial<ConsultRecord> = {}): ConsultRecord {
  return {
    assessmentId: "assessment-12345678",
    email: "jordan@example.com",
    customerName: "Tester Company",
    stripeSessionId: "cs_test",
    paidAt: "2026-12-04T20:00:00.000Z",
    bookingClickedAt: null,
    bookedAt: null,
    bookingStart: null,
    bookingEventId: null,
    intake: null,
    intakeCompleteAt: null,
    intakeResumeToken: null,
    intakeReminder72hSentAt: null,
    intakeReminder24hSentAt: null,
    planGoogleDocId: null,
    prepEventId: null,
    websiteUnreadableUrl: null,
    websiteUnreadableReason: null,
    selectedAreas: ["foundation"],
    amountCents: 24900,
    createdAt: "2026-12-04T19:00:00.000Z",
    updatedAt: "2026-12-04T19:00:00.000Z",
    ...partial,
  };
}

describe("consult plan doc format", () => {
  it("titles docs with Phoenix payment date and legal business name", () => {
    const answers = sampleIntake({ legalName: "Tester Company LLC" });
    assert.equal(consultPlanDocTitle(record(), answers), "12.04.2026 Tester Company LLC");
  });

  it("falls back to assessment company name then date only", () => {
    const answers = sampleIntake({ legalName: "" });
    assert.equal(consultPlanDocTitle(record({ customerName: "Tester Company" }), answers), "12.04.2026 Tester Company");
    assert.equal(consultPlanDocTitle(record({ customerName: "" }), answers), "12.04.2026");
  });

  it("shows none checked copy instead of an unreadable note when noWebsite is set", () => {
    const blocks = consultPlanDocBlocks({
      record: record(),
      answers: sampleIntake({ website: "", noWebsite: true }),
      draft: "Week 1: confirm priorities.",
      areaNames: ["HR Foundation and Compliance"],
      unreadableWebsite: {
        url: "https://midgetwidget.com/",
        reason: "The company website could not be found.",
      },
    });
    assert.equal(blocks[0]?.text.includes("could not be read"), false);
    const clientBlock = blocks.find((block) => block.text.includes("Website:"));
    assert.match(clientBlock?.text ?? "", /Website: none \(client checked no website\)/);
  });

  it("prepends an internal note when the website could not be read", () => {
    const blocks = consultPlanDocBlocks({
      record: record(),
      answers: sampleIntake({ website: "https://midgetwidget.com/" }),
      draft: "Week 1: confirm priorities.",
      areaNames: ["HR Foundation and Compliance"],
      unreadableWebsite: {
        url: "https://midgetwidget.com/",
        reason: "The company website could not be found.",
      },
    });
    assert.match(blocks[0]?.text ?? "", /Note: the website the client entered/);
  });

  it("builds calendar internal plan link line", () => {
    assert.equal(
      calendarPlanDocLine("https://docs.google.com/document/d/abc123/edit"),
      "Plan draft (internal): https://docs.google.com/document/d/abc123/edit"
    );
  });

  it("includes structured sections in doc blocks", () => {
    const blocks = consultPlanDocBlocks({
      record: record(),
      answers: sampleIntake(),
      draft: "Days 1-30\nHire plan.\nDays 31-60\nTrain.\nDays 61-90\nReview.",
      areaNames: ["Foundation"],
    });
    const headings = blocks.filter((block) => block.style === "HEADING_1").map((block) => block.text);
    assert.deepEqual(headings, ["Client info", "90-day goal", "90-day plan", "Answers summary"]);
    const subheads = blocks.filter((block) => block.style === "HEADING_2").map((block) => block.text);
    assert.deepEqual(subheads, ["Days 1-30", "Days 31-60", "Days 61-90"]);
  });
});