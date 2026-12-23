import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { NextRequest } from "next/server";
import { POST as confirmCode } from "@/app/api/book/confirm/route";
import { resetRateLimitStoresForTests } from "@/lib/assessment-rate-limit";
import {
  issueBookVerificationToken,
  type BookVerificationPayload,
} from "@/lib/book-verification-token";
import { generateCandidateSlots, PUBLIC_BOOKING_DURATION_MINUTES } from "@/lib/consult-booking-slots";
import {
  listMockGoogleCalendarEvents,
  resetMockGoogleCalendarForTests,
} from "@/lib/google-calendar-client";

const original = { ...process.env };

function bookingPayload(): BookVerificationPayload {
  const slot = generateCandidateSlots({ durationMinutes: PUBLIC_BOOKING_DURATION_MINUTES })[0];
  assert.ok(slot);
  const end = new Date(
    new Date(slot.start).getTime() + PUBLIC_BOOKING_DURATION_MINUTES * 60 * 1000
  ).toISOString();
  return {
    name: "Jordan Lee",
    company: "Example LLC",
    email: "jordan@example.com",
    employeeBand: "10 to 24",
    topic: "consultation",
    notes: "",
    slotStart: slot.start,
    slotEnd: end,
  };
}

describe("POST /api/book/confirm", () => {
  afterEach(() => {
    process.env = { ...original };
    resetRateLimitStoresForTests();
    resetMockGoogleCalendarForTests();
  });

  it("creates a calendar event when the verification code matches", async () => {
    process.env.GOOGLE_CALENDAR_MOCK = "1";
    process.env.BOOKING_MIN_NOTICE_HOURS = "0";
    process.env.BOOK_VERIFICATION_SECRET = "test";
    process.env.ASSESSMENT_RATE_LIMIT_STORE = "memory";

    const code = "123456";
    const token = issueBookVerificationToken(bookingPayload(), code, process.env);
    const response = await confirmCode(
      new NextRequest("http://localhost/api/book/confirm", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.77" },
        body: JSON.stringify({ token, code }),
      })
    );
    const body = (await response.json()) as { ok?: boolean; bookingStart?: string; error?: string };
    assert.equal(response.status, 200, body.error);
    assert.equal(body.ok, true);
    assert.ok(body.bookingStart);
    const events = listMockGoogleCalendarEvents();
    assert.ok(events.some((event) => event.attendees.includes("jordan@example.com")));
  });

  it("rejects an invalid verification code", async () => {
    process.env.GOOGLE_CALENDAR_MOCK = "1";
    process.env.BOOKING_MIN_NOTICE_HOURS = "0";
    process.env.BOOK_VERIFICATION_SECRET = "test";
    process.env.ASSESSMENT_RATE_LIMIT_STORE = "memory";

    const token = issueBookVerificationToken(bookingPayload(), "111111", process.env);
    const response = await confirmCode(
      new NextRequest("http://localhost/api/book/confirm", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token, code: "000000" }),
      })
    );
    assert.equal(response.status, 400);
  });
});