import { NextRequest, NextResponse } from "next/server";
import { verifyBookVerificationToken } from "@/lib/book-verification-token";
import { consumeBookRateLimit, getClientIp } from "@/lib/book-rate-limit";
import {
  publicBookingEventCopy,
  sendBookConfirmationEmails,
} from "@/lib/public-booking-email";
import { isPublicBookingSlotAvailable } from "@/lib/public-booking-slots";
import { createConsultCalendarEvent, isGoogleCalendarConnected } from "@/lib/google-calendar-client";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const token = String(body?.token ?? "").trim();
    const code = String(body?.code ?? "").trim();
    if (!token || !code) {
      return NextResponse.json(
        { ok: false, error: "Enter the verification code from your email." },
        { status: 400 }
      );
    }

    const verified = verifyBookVerificationToken(token, code);
    if (!verified.ok) {
      return NextResponse.json({ ok: false, error: verified.error }, { status: 400 });
    }

    const ip = getClientIp(request.headers);
    const rate = await consumeBookRateLimit({ ip, email: verified.payload.email });
    if (rate.limited) {
      return NextResponse.json(
        { ok: false, error: "Too many attempts. Please wait and try again." },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds || 60) },
        }
      );
    }

    if (!(await isGoogleCalendarConnected())) {
      return NextResponse.json(
        { ok: false, error: "Online scheduling is not available right now." },
        { status: 503 }
      );
    }

    if (!(await isPublicBookingSlotAvailable(verified.payload.slotStart))) {
      return NextResponse.json(
        { ok: false, error: "That time is no longer available. Start again and pick a new slot." },
        { status: 409 }
      );
    }

    const eventCopy = publicBookingEventCopy(verified.payload);
    const created = await createConsultCalendarEvent({
      start: verified.payload.slotStart,
      end: verified.payload.slotEnd,
      summary: eventCopy.summary,
      description: eventCopy.description,
      attendeeEmail: verified.payload.email,
    });

    await sendBookConfirmationEmails({
      payload: verified.payload,
      hangoutLink: created.hangoutLink,
    });

    return NextResponse.json({
      ok: true,
      bookingStart: verified.payload.slotStart,
      eventId: created.id,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "We could not confirm the booking. Try again or contact us." },
      { status: 500 }
    );
  }
}