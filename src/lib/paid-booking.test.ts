import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { paidBookingUrl } from "@/lib/paid-booking";

const original = { ...process.env };

describe("paid booking links", () => {
  afterEach(() => {
    process.env = { ...original };
  });

  it("uses the matching env var and no default calendar", () => {
    process.env.BOOKING_URL_60 = "https://example.com/sixty";
    process.env.BOOKING_URL_90 = "https://example.com/ninety";
    process.env.BOOKING_URL_120 = "https://example.com/onetwenty";

    assert.match(paidBookingUrl({ callMinutes: 60, email: "jordan@example.com" }) ?? "", /^https:\/\/example.com\/sixty/);
    assert.match(paidBookingUrl({ callMinutes: 90 }) ?? "", /^https:\/\/example.com\/ninety/);
    assert.match(paidBookingUrl({ callMinutes: 120 }) ?? "", /^https:\/\/example.com\/onetwenty/);
    assert.equal((paidBookingUrl({ callMinutes: 120 }) ?? "").includes("calendar.app.google"), false);

    delete process.env.BOOKING_URL_120;
    assert.equal(paidBookingUrl({ callMinutes: 120 }), null);
    delete process.env.BOOKING_URL_90;
    assert.equal(paidBookingUrl({ callMinutes: 90 }), null);
  });
});
