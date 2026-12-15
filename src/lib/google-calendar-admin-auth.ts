import { timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";

export const ADMIN_SECRET_HEADER = "x-admin-secret";

export function googleCalendarAdminSecret(): string {
  return process.env.GOOGLE_CALENDAR_ADMIN_SECRET?.trim() ?? "";
}

/** Accept GOOGLE_CALENDAR_ADMIN_SECRET only via header; constant-time compare. */
export function authorizedGoogleCalendarAdmin(request: NextRequest): boolean {
  const secret = googleCalendarAdminSecret();
  if (!secret) return false;
  const provided = request.headers.get(ADMIN_SECRET_HEADER)?.trim() ?? "";
  if (!provided) return false;
  const expected = Buffer.from(secret, "utf8");
  const actual = Buffer.from(provided, "utf8");
  if (expected.length !== actual.length) return false;
  return timingSafeEqual(expected, actual);
}