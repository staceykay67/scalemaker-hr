import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { sampleIntake } from "@/lib/consult-intake";
import { runIntakeNotifyAndDraft } from "@/lib/consult-intake-pipeline";
import { renderIntakeReminderEmail } from "@/lib/consult-intake-reminders";
import { clientPlanConfirmation } from "@/lib/plan-mail";
import { getConsultStore, resetConsultStoreForTests, type ConsultRecord } from "@/lib/consult-store";

const original = { ...process.env };

function bookedRecord(partial: Partial<ConsultRecord> = {}): ConsultRecord {
  return {
    assessmentId: "assessment-12345678",
    email: "jordan@example.com",
    customerName: "Jordan Lee",
    stripeSessionId: "cs_test_pipe",
    paidAt: "2026-01-01T12:00:00.000Z",
    bookingClickedAt: null,
    bookedAt: "2026-01-01T13:00:00.000Z",
    bookingStart: "2026-01-08T17:00:00.000Z",
    bookingEventId: "evt_pipe",
    intake: sampleIntake({ website: "https://midgetwidget.com/" }),
    intakeCompleteAt: null,
    intakeResumeToken: "resume-token",
    intakeReminder72hSentAt: null,
    intakeReminder24hSentAt: null,
    planGoogleDocId: null,
    prepEventId: null,
    websiteUnreadableUrl: null,
    websiteUnreadableReason: null,
    selectedAreas: ["foundation", "leadership"],
    amountCents: 24900,
    createdAt: "2026-01-01T12:00:00.000Z",
    updatedAt: "2026-01-01T13:00:00.000Z",
    ...partial,
  };
}

describe("runIntakeNotifyAndDraft unreadable website", () => {
  afterEach(() => {
    process.env = { ...original };
    resetConsultStoreForTests();
  });

  it("persists unreadable website for booked consults and keeps paid confirmation unchanged", async () => {
    process.env.CONSULT_STORE = "memory";
    const store = getConsultStore();
    await store.markPaid({
      assessmentId: "assessment-12345678",
      email: "jordan@example.com",
      customerName: "Jordan Lee",
      stripeSessionId: "cs_test_pipe",
      selectedAreas: ["foundation", "leadership"],
      amountCents: 24900,
    });
    await store.bookConsult({
      assessmentId: "assessment-12345678",
      bookingStart: "2026-01-08T17:00:00.000Z",
      bookingEventId: "evt_pipe",
    });
    await store.ensureResumeToken("assessment-12345678");
    await store.saveIntake("assessment-12345678", sampleIntake({ website: "https://midgetwidget.com/" }));

    await runIntakeNotifyAndDraft({
      record: bookedRecord(),
      answers: sampleIntake({ website: "https://midgetwidget.com/" }),
      draftBundle: {
        draft: "Week 1: outline priorities.",
        note: "A plan draft was written for Stacey.",
        unreadableWebsite: {
          url: "https://midgetwidget.com/",
          reason: "The company website could not be found.",
        },
      },
      skipPlanDocSync: true,
    });

    const saved = await store.getByAssessmentId("assessment-12345678");
    assert.equal(saved?.websiteUnreadableUrl, "https://midgetwidget.com/");
    assert.equal(saved?.websiteUnreadableReason, "The company website could not be found.");

    const reminder = renderIntakeReminderEmail({
      record: saved!,
      origin: "http://localhost:43127",
    });
    assert.match(reminder?.text ?? "", /couldn't read the website you entered/);

    const paid = await clientPlanConfirmation(saved!);
    assert.equal(paid?.text.includes("couldn't read the website you entered"), false);
  });
});