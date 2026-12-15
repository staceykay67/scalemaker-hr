import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { consultBookingPath, consultBookingUrl } from "@/lib/paid-booking";

describe("site consult booking links", () => {
  it("builds session and assessment paths without external calendars", () => {
    assert.equal(
      consultBookingPath({ sessionId: "cs_test_123" }),
      "/assessment/consult/book?session_id=cs_test_123"
    );
    assert.equal(
      consultBookingPath({ assessmentId: "assessment-12345678" }),
      "/assessment/consult/book?assessmentId=assessment-12345678"
    );
    const url = consultBookingUrl({
      origin: "http://localhost:43127",
      sessionId: "cs_test_123",
    });
    assert.match(url ?? "", /^http:\/\/localhost:43127\/assessment\/consult\/book\?session_id=/);
    assert.equal(url?.includes("calendar.app.google"), false);
    assert.equal(url?.includes("BOOKING_URL"), false);
  });
});