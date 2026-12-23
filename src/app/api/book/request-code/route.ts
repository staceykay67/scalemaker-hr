import { NextRequest, NextResponse } from "next/server";
import {
  generateBookVerificationCode,
  issueBookVerificationToken,
} from "@/lib/book-verification-token";
import { readBookRequestBody } from "@/lib/book-request";
import { consumeBookRateLimit, getClientIp } from "@/lib/book-rate-limit";
import { sendBookVerificationCodeEmail } from "@/lib/public-booking-email";
import { isPublicBookingSlotAvailable } from "@/lib/public-booking-slots";
import { isGoogleCalendarConnected } from "@/lib/google-calendar-client";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = readBookRequestBody(body);
    if (!parsed.ok) {
      return NextResponse.json({ ok: false, error: parsed.error }, { status: parsed.status });
    }

    const ip = getClientIp(request.headers);
    const rate = await consumeBookRateLimit({ ip, email: parsed.payload.email });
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
        {
          ok: false,
          error:
            "Online scheduling is not available yet. Use the contact form and we will reply by email.",
        },
        { status: 503 }
      );
    }

    if (!(await isPublicBookingSlotAvailable(parsed.payload.slotStart))) {
      return NextResponse.json(
        { ok: false, error: "That time is no longer available. Choose another slot." },
        { status: 409 }
      );
    }

    const code = generateBookVerificationCode();
    const token = issueBookVerificationToken(parsed.payload, code);
    const sent = await sendBookVerificationCodeEmail({
      email: parsed.payload.email,
      code,
      name: parsed.payload.name,
    });

    if (!sent.ok && sent.skipped !== "missing-key") {
      return NextResponse.json(
        { ok: false, error: "We could not send the verification email. Try again in a moment." },
        { status: 502 }
      );
    }

    if (sent.skipped === "missing-key" && process.env.NODE_ENV === "production") {
      return NextResponse.json(
        { ok: false, error: "Email is not configured for verification yet." },
        { status: 503 }
      );
    }

    return NextResponse.json({
      ok: true,
      token,
      emailHint: maskEmail(parsed.payload.email),
    });
  } catch {
    return NextResponse.json({ ok: false, error: "Could not start verification." }, { status: 400 });
  }
}

function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) return "your email";
  const visible = local.length <= 2 ? local[0] ?? "*" : `${local.slice(0, 2)}…`;
  return `${visible}@${domain}`;
}