import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { remindersDueForConsult, renderIntakeReminderEmail } from "@/lib/consult-intake-reminders";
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
    bookingStart: "2026-01-05T17:00:00.000Z",
    bookingEventId: "evt_1",
    intake: sampleIntake(),
    intakeCompleteAt: null,
    intakeResumeToken: "abc123resume",
    intakeReminder72hSentAt: null,
    intakeReminder24hSentAt: null,
    selectedAreas: ["foundation", "leadership"],
    amountCents: 24900,
    createdAt: "2026-01-01T12:00:00.000Z",
    updatedAt: "2026-01-01T12:30:00.000Z",
    ...overrides,
  };
}

describe("consult intake reminders", () => {
  it("sends 72h and 24h reminders in the due window", () => {
    const now = new Date("2026-01-03T17:30:00.000Z");
    const due = remindersDueForConsult(
      record({ bookingStart: "2026-01-05T17:00:00.000Z", bookedAt: "2026-01-01T12:00:00.000Z" }),
      now
    );
    assert.deepEqual(due, ["72h"]);
  });

  it("skips the 72h reminder when booking was within 72 hours of the call", () => {
    const now = new Date("2026-01-05T10:00:00.000Z");
    const due = remindersDueForConsult(
      record({
        bookingStart: "2026-01-05T17:00:00.000Z",
        bookedAt: "2026-01-04T20:00:00.000Z",
      }),
      now
    );
    assert.ok(!due.includes("72h"));
    assert.ok(due.includes("24h"));
  });

  it("renders the client reminder email with the resume link", () => {
    const email = renderIntakeReminderEmail({
      record: record({}),
      origin: "http://localhost:43127",
    });
    assert.ok(email);
    assert.equal(email?.subject, "A few quick questions before your call");
    assert.match(email?.text ?? "", /http:\/\/localhost:43127\/assessment\/consult\/follow-up/);
  });
});