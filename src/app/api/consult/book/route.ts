import { NextRequest, NextResponse } from "next/server";
import { loadPaidConsultForBooking } from "@/lib/consult-booking-access";
import { filterSlotsByBusy, generateCandidateSlots } from "@/lib/consult-booking-slots";
import { sendStaceyConsultBookedNotice } from "@/lib/consult-booking-notify";
import { formatAreaList } from "@/lib/plan-pricing";
import { getConsultStore } from "@/lib/consult-store";
import {
  createConsultCalendarEvent,
  isGoogleCalendarConnected,
  queryFreeBusy,
} from "@/lib/google-calendar-client";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Booking details are missing." }, { status: 400 });
  }
  const source = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const sessionId = typeof source.session_id === "string" ? source.session_id.trim() : undefined;
  const assessmentId = typeof source.assessmentId === "string" ? source.assessmentId.trim() : undefined;
  const start = typeof source.start === "string" ? source.start.trim() : "";

  const loaded = await loadPaidConsultForBooking({ sessionId, assessmentId });
  if ("error" in loaded) {
    return NextResponse.json({ ok: false, error: loaded.error }, { status: loaded.status });
  }

  const { record, quote } = loaded;
  if (record.bookedAt) {
    return NextResponse.json({
      ok: true,
      alreadyBooked: true,
      bookingStart: record.bookingStart,
    });
  }

  if (!(await isGoogleCalendarConnected())) {
    return NextResponse.json(
      { ok: false, error: "Online booking is not available yet. Stacey will email you to schedule." },
      { status: 503 }
    );
  }

  if (!start) {
    return NextResponse.json({ ok: false, error: "Choose a time slot." }, { status: 400 });
  }

  const startMs = new Date(start).getTime();
  if (!Number.isFinite(startMs)) {
    return NextResponse.json({ ok: false, error: "Choose a valid time slot." }, { status: 400 });
  }

  const end = new Date(startMs + quote.callMinutes * 60 * 1000).toISOString();
  const candidates = generateCandidateSlots({ durationMinutes: quote.callMinutes });
  const allowed = candidates.some((slot) => slot.start === new Date(start).toISOString());
  if (!allowed) {
    return NextResponse.json({ ok: false, error: "That time is no longer available." }, { status: 409 });
  }

  const busy = await queryFreeBusy({
    timeMin: new Date(startMs - 60 * 60 * 1000).toISOString(),
    timeMax: new Date(startMs + quote.callMinutes * 60 * 1000 + 60 * 60 * 1000).toISOString(),
  });
  const stillFree = filterSlotsByBusy(
    [{ start: new Date(start).toISOString(), end }],
    busy,
    quote.callMinutes
  );
  if (!stillFree.length) {
    return NextResponse.json({ ok: false, error: "That time was just taken. Pick another slot." }, { status: 409 });
  }

  const summary = `Scalemaker HR walkthrough - ${record.customerName || record.email}`;
  const description = [
    `Assessment ID: ${record.assessmentId}`,
    `Areas: ${formatAreaList(quote.areaNames)}`,
    `${quote.callLabel} walkthrough`,
  ].join("\n");

  let eventId: string;
  try {
    const created = await createConsultCalendarEvent({
      start: new Date(start).toISOString(),
      end,
      summary,
      description,
      attendeeEmail: record.email,
    });
    eventId = created.id;
  } catch {
    return NextResponse.json(
      { ok: false, error: "We could not create the calendar event. Try again or email Stacey." },
      { status: 502 }
    );
  }

  const booked = await getConsultStore().bookConsult({
    assessmentId: record.assessmentId,
    bookingStart: new Date(start).toISOString(),
    bookingEventId: eventId,
  });

  if (!booked.record) {
    return NextResponse.json({ ok: false, error: "Booking failed." }, { status: 500 });
  }

  if (!booked.booked) {
    return NextResponse.json({
      ok: true,
      alreadyBooked: true,
      bookingStart: booked.record.bookingStart,
    });
  }

  try {
    await sendStaceyConsultBookedNotice(booked.record);
  } catch {
  }

  return NextResponse.json({
    ok: true,
    booked: true,
    bookingStart: booked.record.bookingStart,
  });
}