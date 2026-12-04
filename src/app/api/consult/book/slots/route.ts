import { NextRequest, NextResponse } from "next/server";
import { loadPaidConsultForBooking } from "@/lib/consult-booking-access";
import {
  filterSlotsByBusy,
  generateCandidateSlots,
  groupSlotsByDay,
} from "@/lib/consult-booking-slots";
import { bookingTimezone } from "@/lib/google-calendar-config";
import { isGoogleCalendarConnected, queryFreeBusy } from "@/lib/google-calendar-client";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const sessionId = request.nextUrl.searchParams.get("session_id") ?? undefined;
  const assessmentId = request.nextUrl.searchParams.get("assessmentId") ?? undefined;
  const loaded = await loadPaidConsultForBooking({ sessionId, assessmentId });
  if ("error" in loaded) {
    return NextResponse.json({ ok: false, error: loaded.error }, { status: loaded.status });
  }

  const { record, quote } = loaded;
  const connected = await isGoogleCalendarConnected();

  if (record.bookedAt && record.bookingStart) {
    return NextResponse.json({
      ok: true,
      booked: true,
      bookingStart: record.bookingStart,
      callMinutes: quote.callMinutes,
      callLabel: quote.callLabel,
      calendarConnected: connected,
      timezone: bookingTimezone(),
    });
  }

  if (!connected) {
    return NextResponse.json({
      ok: true,
      booked: false,
      calendarConnected: false,
      callMinutes: quote.callMinutes,
      callLabel: quote.callLabel,
    });
  }

  const candidates = generateCandidateSlots({ durationMinutes: quote.callMinutes });
  const timeMin = candidates[0]?.start ?? new Date().toISOString();
  const timeMax = candidates[candidates.length - 1]?.end ?? new Date(Date.now() + 86400000).toISOString();
  const busy = candidates.length ? await queryFreeBusy({ timeMin, timeMax }) : [];
  const available = filterSlotsByBusy(candidates, busy, quote.callMinutes);
  const tz = bookingTimezone();
  return NextResponse.json({
    ok: true,
    booked: false,
    calendarConnected: true,
    callMinutes: quote.callMinutes,
    callLabel: quote.callLabel,
    timezone: tz,
    days: groupSlotsByDay(available, tz),
  });
}