import type { PlanCallMinutes } from "@/lib/plan-pricing";

export const PUBLIC_BOOKING_DURATION_MINUTES = 30;

export type SlotDurationMinutes = PlanCallMinutes | typeof PUBLIC_BOOKING_DURATION_MINUTES;
import {
  bookingBufferMinutes,
  bookingHourEnd,
  bookingHourStart,
  bookingMinNoticeHours,
  bookingTimezone,
  bookingWindowDays,
} from "@/lib/google-calendar-config";

export type BookingSlot = {
  start: string;
  end: string;
};

export type BusyInterval = { start: string; end: string };

const SLOT_STEP_MINUTES = 15;

export function generateCandidateSlots(input: {
  now?: Date;
  durationMinutes: SlotDurationMinutes;
}): BookingSlot[] {
  const now = input.now ?? new Date();
  const tz = bookingTimezone();
  const minStart = new Date(now.getTime() + bookingMinNoticeHours() * 60 * 60 * 1000);
  const windowEnd = new Date(now.getTime() + bookingWindowDays() * 24 * 60 * 60 * 1000);
  const hourStart = bookingHourStart();
  const hourEnd = bookingHourEnd();
  const durationMs = input.durationMinutes * 60 * 1000;
  const bufferMs = bookingBufferMinutes() * 60 * 1000;

  const slots: BookingSlot[] = [];
  let cursor = startOfLocalDay(minStart, tz);

  while (cursor.getTime() < windowEnd.getTime()) {
    const weekday = weekdayInTz(cursor, tz);
    if (weekday >= 1 && weekday <= 5) {
      for (let minutes = hourStart * 60; minutes + input.durationMinutes <= hourEnd * 60; minutes += SLOT_STEP_MINUTES) {
        const start = addMinutesOnCalendarDay(cursor, minutes, tz);
        const end = new Date(start.getTime() + durationMs);
        if (start.getTime() < minStart.getTime()) continue;
        if (end.getTime() > windowEnd.getTime()) continue;
        if (overlapsBusy(start, end, bufferMs, [])) {
          slots.push({ start: start.toISOString(), end: end.toISOString() });
        }
      }
    }
    cursor = addDaysInTz(cursor, 1, tz);
  }

  return slots;
}

export function filterSlotsByBusy(
  slots: BookingSlot[],
  busy: BusyInterval[],
  durationMinutes: SlotDurationMinutes
): BookingSlot[] {
  const bufferMs = bookingBufferMinutes() * 60 * 1000;
  const durationMs = durationMinutes * 60 * 1000;
  return slots.filter((slot) => {
    const start = new Date(slot.start);
    const end = new Date(start.getTime() + durationMs);
    return overlapsBusy(start, end, bufferMs, busy);
  });
}

function overlapsBusy(
  start: Date,
  end: Date,
  bufferMs: number,
  busy: BusyInterval[]
): boolean {
  const paddedStart = start.getTime() - bufferMs;
  const paddedEnd = end.getTime() + bufferMs;
  for (const interval of busy) {
    const bStart = new Date(interval.start).getTime();
    const bEnd = new Date(interval.end).getTime();
    if (paddedStart < bEnd && paddedEnd > bStart) {
      return false;
    }
  }
  return true;
}

function startOfLocalDay(instant: Date, timeZone: string): Date {
  const parts = datePartsInTz(instant, timeZone);
  return zonedDateTimeToUtc(
  { year: parts.year, month: parts.month, day: parts.day, hour: 0, minute: 0 },
  timeZone
  );
}

function addDaysInTz(instant: Date, days: number, timeZone: string): Date {
  const parts = datePartsInTz(instant, timeZone);
  const noon = zonedDateTimeToUtc(
    { year: parts.year, month: parts.month, day: parts.day, hour: 12, minute: 0 },
    timeZone
  );
  return new Date(noon.getTime() + days * 24 * 60 * 60 * 1000);
}

function addMinutesOnCalendarDay(dayStartUtc: Date, minutesFromMidnight: number, timeZone: string): Date {
  const parts = datePartsInTz(dayStartUtc, timeZone);
  const hour = Math.floor(minutesFromMidnight / 60);
  const minute = minutesFromMidnight % 60;
  return zonedDateTimeToUtc(
    { year: parts.year, month: parts.month, day: parts.day, hour, minute },
    timeZone
  );
}

function weekdayInTz(instant: Date, timeZone: string): number {
  const name = new Intl.DateTimeFormat("en-US", { timeZone, weekday: "short" }).format(instant);
  const map: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return map[name] ?? 0;
}

function datePartsInTz(instant: Date, timeZone: string) {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const parts = formatter.formatToParts(instant);
  const read = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? "0");
  return {
    year: read("year"),
    month: read("month"),
    day: read("day"),
    hour: read("hour"),
    minute: read("minute"),
  };
}

function zonedDateTimeToUtc(
  input: { year: number; month: number; day: number; hour: number; minute: number },
  timeZone: string
): Date {
  const guess = new Date(Date.UTC(input.year, input.month - 1, input.day, input.hour, input.minute));
  const offset = tzOffsetMinutes(guess, timeZone);
  return new Date(guess.getTime() - offset * 60 * 1000);
}

function tzOffsetMinutes(instant: Date, timeZone: string): number {
  const parts = datePartsInTz(instant, timeZone);
  const asUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute);
  return (asUtc - instant.getTime()) / 60000;
}

export function groupSlotsByDay(slots: BookingSlot[], timeZone: string): Array<{ dayKey: string; label: string; slots: BookingSlot[] }> {
  const groups = new Map<string, BookingSlot[]>();
  for (const slot of slots) {
    const key = dayKeyInTz(new Date(slot.start), timeZone);
    const list = groups.get(key) ?? [];
    list.push(slot);
    groups.set(key, list);
  }
  return [...groups.entries()].map(([dayKey, daySlots]) => ({
    dayKey,
    label: formatDayLabel(dayKey, timeZone),
    slots: daySlots,
  }));
}

function dayKeyInTz(instant: Date, timeZone: string): string {
  const parts = datePartsInTz(instant, timeZone);
  return `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`;
}

function formatDayLabel(dayKey: string, timeZone: string): string {
  const [y, m, d] = dayKey.split("-").map(Number);
  const instant = zonedDateTimeToUtc({ year: y, month: m, day: d, hour: 12, minute: 0 }, timeZone);
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(instant);
}

export function formatSlotTime(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(new Date(iso));
}