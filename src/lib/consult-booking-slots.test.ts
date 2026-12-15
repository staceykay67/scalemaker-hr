import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  filterSlotsByBusy,
  generateCandidateSlots,
  groupSlotsByDay,
} from "@/lib/consult-booking-slots";
import { bookingMinNoticeHours } from "@/lib/google-calendar-config";

const original = { ...process.env };

describe("consult booking slots", () => {
  afterEach(() => {
    process.env = { ...original };
  });

  it("defaults booking min notice to 48 hours", () => {
    delete process.env.BOOKING_MIN_NOTICE_HOURS;
    assert.equal(bookingMinNoticeHours(), 48);
  });

  it("generates weekday slots within configured hours", () => {
    process.env.BOOKING_TIMEZONE = "America/Phoenix";
    process.env.BOOKING_HOUR_START = "9";
    process.env.BOOKING_HOUR_END = "17";
    process.env.BOOKING_MIN_NOTICE_HOURS = "24";
    process.env.BOOKING_WINDOW_DAYS = "7";
    process.env.BOOKING_BUFFER_MINUTES = "15";
    const now = new Date("2026-01-05T16:00:00.000Z");
    const slots = generateCandidateSlots({ now, durationMinutes: 60 });
    assert.ok(slots.length > 0);
    const first = new Date(slots[0].start);
    assert.ok(first.getTime() >= now.getTime() + 24 * 60 * 60 * 1000);
  });

  it("removes slots overlapping busy intervals", () => {
    const slots = [
      { start: "2026-01-06T17:00:00.000Z", end: "2026-01-06T18:00:00.000Z" },
      { start: "2026-01-06T19:00:00.000Z", end: "2026-01-06T20:00:00.000Z" },
    ];
    const busy = [{ start: "2026-01-06T17:30:00.000Z", end: "2026-01-06T18:30:00.000Z" }];
    const free = filterSlotsByBusy(slots, busy, 60);
    assert.equal(free.length, 1);
    assert.equal(free[0].start, slots[1].start);
  });

  it("groups slots by day", () => {
    const groups = groupSlotsByDay(
      [
        { start: "2026-01-06T17:00:00.000Z", end: "2026-01-06T18:00:00.000Z" },
        { start: "2026-01-07T17:00:00.000Z", end: "2026-01-07T18:00:00.000Z" },
      ],
      "America/Phoenix"
    );
    assert.equal(groups.length, 2);
  });
});