import { NextRequest, NextResponse } from "next/server";
import { authorizedGoogleCalendarAdmin, googleCalendarAdminSecret } from "@/lib/google-calendar-admin-auth";

export function unauthorizedAdmin() {
  return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
}

export function adminApiGate(request: NextRequest, logLabel: string): NextResponse | null {
  if (!googleCalendarAdminSecret()) {
    console.warn(`${logLabel}: GOOGLE_CALENDAR_ADMIN_SECRET is not set.`);
    return unauthorizedAdmin();
  }
  if (!authorizedGoogleCalendarAdmin(request)) {
    console.warn(`${logLabel}: invalid or missing admin credentials.`);
    return unauthorizedAdmin();
  }
  return null;
}