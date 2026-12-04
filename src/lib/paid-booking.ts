import type { PlanCallMinutes } from "@/lib/plan-pricing";

const BOOKING_ENV: Record<PlanCallMinutes, string> = {
  60: "BOOKING_URL_60",
  90: "BOOKING_URL_90",
  120: "BOOKING_URL_120",
};

/**
 * Paid walkthrough links. 60, 90, and 120 minute URLs are separate.
 * Each one comes only from its own env var. There is no default calendar.
 */
export function paidBookingUrl(input: {
  callMinutes: PlanCallMinutes;
  name?: string;
  email?: string;
}): string | null {
  const raw = process.env[BOOKING_ENV[input.callMinutes]]?.trim() ?? "";
  if (!raw) return null;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const name = input.name?.trim();
  const email = input.email?.trim();
  if (name) url.searchParams.set("name", name);
  if (email) url.searchParams.set("email", email);
  return url.toString();
}
