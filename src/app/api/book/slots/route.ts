import { NextResponse } from "next/server";
import { loadPublicBookingSlots } from "@/lib/public-booking-slots";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const loaded = await loadPublicBookingSlots();
  if (!loaded.calendarConnected) {
    return NextResponse.json(
      {
        ok: true,
        calendarConnected: false,
        message:
          "Online scheduling is not available in this environment yet. Use the contact form and we will reply by email.",
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  }
  return NextResponse.json(
    {
      ok: true,
      calendarConnected: true,
      timezone: loaded.timezone,
      days: loaded.days,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}