import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/book/request-code/route";
import { resetRateLimitStoresForTests } from "@/lib/assessment-rate-limit";
import { generateCandidateSlots, PUBLIC_BOOKING_DURATION_MINUTES } from "@/lib/consult-booking-slots";

const original = { ...process.env };

function bookBody(overrides: Record<string, unknown> = {}) {
  const slot = generateCandidateSlots({ durationMinutes: PUBLIC_BOOKING_DURATION_MINUTES })[0];
  assert.ok(slot);
  return {
    name: "Jordan Lee",
    company: "Example LLC",
    email: "jordan@example.com",
    employeeBand: "10 to 24",
    topic: "consultation",
    notes: "Looking forward",
    slotStart: slot.start,
    website: "",
    ...overrides,
  };
}

describe("POST /api/book/request-code", () => {
  afterEach(() => {
    process.env = { ...original };
    resetRateLimitStoresForTests();
  });

  it("returns a token for a valid request when calendar mock is enabled", async () => {
    process.env.GOOGLE_CALENDAR_MOCK = "1";
    process.env.BOOKING_MIN_NOTICE_HOURS = "0";
    process.env.BOOK_VERIFICATION_SECRET = "test";
    process.env.ASSESSMENT_RATE_LIMIT_STORE = "memory";

    const response = await POST(
      new NextRequest("http://localhost/api/book/request-code", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.10" },
        body: JSON.stringify(bookBody()),
      })
    );
    const body = (await response.json()) as { ok?: boolean; token?: string };
    assert.equal(response.status, 200);
    assert.equal(body.ok, true);
    assert.ok(body.token?.includes("."));
  });

  it("rejects honeypot submissions", async () => {
    process.env.GOOGLE_CALENDAR_MOCK = "1";
    process.env.BOOKING_MIN_NOTICE_HOURS = "0";

    const response = await POST(
      new NextRequest("http://localhost/api/book/request-code", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(bookBody({ website: "https://spam.test" })),
      })
    );
    assert.equal(response.status, 400);
  });

  it("rate limits repeated requests from the same IP", async () => {
    process.env.GOOGLE_CALENDAR_MOCK = "1";
    process.env.BOOKING_MIN_NOTICE_HOURS = "0";
    process.env.BOOK_RATE_LIMIT_MAX_PER_IP = "1";
    process.env.BOOK_RATE_LIMIT_WINDOW_HOURS = "1";
    process.env.ASSESSMENT_RATE_LIMIT_STORE = "memory";

    const headers = {
      "content-type": "application/json",
      "x-forwarded-for": "198.51.100.44",
    };

    const first = await POST(
      new NextRequest("http://localhost/api/book/request-code", {
        method: "POST",
        headers,
        body: JSON.stringify(bookBody({ email: "one@example.com" })),
      })
    );
    assert.equal(first.status, 200);

    const second = await POST(
      new NextRequest("http://localhost/api/book/request-code", {
        method: "POST",
        headers,
        body: JSON.stringify(bookBody({ email: "two@example.com" })),
      })
    );
    assert.equal(second.status, 429);
  });
});