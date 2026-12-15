export const GOOGLE_OAUTH_SCOPES = [
  "https://www.googleapis.com/auth/calendar.freebusy",
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/drive.file",
].join(" ");

export const GOOGLE_CALENDAR_CALLBACK_PATH = "/api/google-calendar/callback";

export function googleOAuthRedirectUri(origin: string): string {
  const base = origin.replace(/\/$/, "");
  return `${base}${GOOGLE_CALENDAR_CALLBACK_PATH}`;
}

/** Production callback must use www per product requirement. */
export function productionGoogleCallbackUri(): string {
  return "https://www.scalemakerhr.com/api/google-calendar/callback";
}

export function bookingTimezone(): string {
  return process.env.BOOKING_TIMEZONE?.trim() || "America/Phoenix";
}

export function bookingHourStart(): number {
  return readIntEnv("BOOKING_HOUR_START", 9, 0, 23);
}

export function bookingHourEnd(): number {
  return readIntEnv("BOOKING_HOUR_END", 17, 1, 24);
}

export function bookingMinNoticeHours(): number {
  return readIntEnv("BOOKING_MIN_NOTICE_HOURS", 48, 0, 168);
}

export function bookingWindowDays(): number {
  return readIntEnv("BOOKING_WINDOW_DAYS", 21, 1, 90);
}

export function bookingBufferMinutes(): number {
  return readIntEnv("BOOKING_BUFFER_MINUTES", 15, 0, 120);
}

export function googleCalendarId(): string {
  return process.env.GOOGLE_CALENDAR_ID?.trim() || "primary";
}

function readIntEnv(name: string, fallback: number, min: number, max: number): number {
  const raw = process.env[name]?.trim();
  if (!raw) return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(value)));
}