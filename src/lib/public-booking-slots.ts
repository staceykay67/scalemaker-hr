import {
  filterSlotsByBusy,
  generateCandidateSlots,
  groupSlotsByDay,
  PUBLIC_BOOKING_DURATION_MINUTES,
} from "@/lib/consult-booking-slots";
import { bookingTimezone } from "@/lib/google-calendar-config";
import { isGoogleCalendarConnected, queryFreeBusy } from "@/lib/google-calendar-client";

export type PublicBookingSlotsResult =
  | { ok: true; calendarConnected: false }
  | {
      ok: true;
      calendarConnected: true;
      timezone: string;
      days: ReturnType<typeof groupSlotsByDay>;
    };

export async function loadPublicBookingSlots(): Promise<PublicBookingSlotsResult> {
  const connected = await isGoogleCalendarConnected();
  if (!connected) {
    return { ok: true, calendarConnected: false };
  }

  const durationMinutes = PUBLIC_BOOKING_DURATION_MINUTES;
  const candidates = generateCandidateSlots({ durationMinutes });
  const timeMin = candidates[0]?.start ?? new Date().toISOString();
  const timeMax =
    candidates[candidates.length - 1]?.end ??
    new Date(Date.now() + 86400000).toISOString();
  const busy = candidates.length ? await queryFreeBusy({ timeMin, timeMax }) : [];
  const available = filterSlotsByBusy(candidates, busy, durationMinutes);
  const tz = bookingTimezone();

  return {
    ok: true,
    calendarConnected: true,
    timezone: tz,
    days: groupSlotsByDay(available, tz),
  };
}

/** Returns true when the ISO start time is still offered on the public calendar. */
export async function isPublicBookingSlotAvailable(slotStart: string): Promise<boolean> {
  const loaded = await loadPublicBookingSlots();
  if (!loaded.ok || !loaded.calendarConnected) return false;
  return loaded.days.some((day) => day.slots.some((slot) => slot.start === slotStart));
}