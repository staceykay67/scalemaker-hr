import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  reminderKindDue,
  remindersDueForConsult,
  renderIntakeReminderEmail,
} from "@/lib/consult-intake-reminders";
import { sampleIntake } from "@/lib/consult-intake";
import type { ConsultRecord } from "@/lib/consult-store";

function record(overrides: Partial<ConsultRecord>): ConsultRecord {
  return {
    assessmentId: "assessment-12345678",
    email: "client@example.com",
    customerName: "Jordan Lee",
    stripeSessionId: "cs_test_abc",
    paidAt: "2026-01-01T12:00:00.000Z",
    bookingClickedAt: null,
    bookedAt: "2026-01-01T12:30:00.000Z",
    bookingStart: "2026-01-08T17:00:00.000Z",
    bookingEventId: "evt_1",
    intake: sampleIntake(),
    intakeCompleteAt: null,
    intakeResumeToken: "abc123resume",
    intakeReminder72hSentAt: null,
    intakeReminder24hSentAt: null,
    planGoogleDocId: null,
    prepEventId: null,
    websiteUnreadableUrl: null,
    websiteUnreadableReason: null,
    selectedAreas: ["foundation", "leadership"],
    amountCents: 24900,
    createdAt: "2026-01-01T12:00:00.000Z",
    updatedAt: "2026-01-01T12:30:00.000Z",
    ...overrides,
  };
}

describe("consult intake reminders", () => {
  it("returns at most one reminder kind per daily cron run", () => {
    const now = new Date("2026-01-06T14:00:00.000Z");
    const due = remindersDueForConsult(record({ bookingStart: "2026-01-08T17:00:00.000Z" }), now);
    assert.ok(due.length <= 1);
  });

  it("sends the early reminder when the call is about 48-96 hours away", () => {
    const now = new Date("2026-01-05T14:00:00.000Z");
    const kind = reminderKindDue(record({ bookingStart: "2026-01-08T17:00:00.000Z" }), now);
    assert.equal(kind, "72h");
  });

  it("sends the day-before reminder when the call is within about 48 hours", () => {
    const now = new Date("2026-01-08T10:00:00.000Z");
    const kind = reminderKindDue(record({ bookingStart: "2026-01-08T17:00:00.000Z" }), now);
    assert.equal(kind, "24h");
  });

  it("prefers the day-before window over the early window when both could apply", () => {
    const now = new Date("2026-01-07T14:00:00.000Z");
    const kind = reminderKindDue(record({ bookingStart: "2026-01-08T17:00:00.000Z" }), now);
    assert.equal(kind, "24h");
    assert.deepEqual(remindersDueForConsult(record({ bookingStart: "2026-01-08T17:00:00.000Z" }), now), [
      "24h",
    ]);
  });

  it("does not send when the call is too far out or already reminded", () => {
    const far = new Date("2026-01-01T14:00:00.000Z");
    assert.equal(reminderKindDue(record({ bookingStart: "2026-01-08T17:00:00.000Z" }), far), null);
    const reminded = new Date("2026-01-08T10:00:00.000Z");
    assert.equal(
      reminderKindDue(
        record({
          bookingStart: "2026-01-08T17:00:00.000Z",
          intakeReminder24hSentAt: "2026-01-08T10:00:00.000Z",
        }),
        reminded
      ),
      null
    );
  });

  it("renders the client reminder email with the resume link", () => {
    const email = renderIntakeReminderEmail({
      record: record({}),
      origin: "http://localhost:43127",
    });
    assert.ok(email);
    assert.equal(email?.subject, "A few quick questions before your call");
    assert.match(email?.text ?? "", /http:\/\/localhost:43127\/assessment\/consult\/follow-up/);
    assert.equal(email?.text.includes("couldn't read the website you entered"), false);
  });

  it("adds the unreadable website line only when stored on the consult", () => {
    const email = renderIntakeReminderEmail({
      record: record({
        websiteUnreadableUrl: "https://midgetwidget.com/",
        websiteUnreadableReason: "The company website could not be found.",
      }),
      origin: "http://localhost:43127",
    });
    assert.match(email?.text ?? "", /couldn't read the website you entered \(https:\/\/midgetwidget.com\/\)/);
    assert.match(email?.text ?? "", /reply with the correct address/);
  });
});