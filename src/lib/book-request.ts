import { isBusinessEmail, isValidEmailFormat } from "@/lib/business-email";
import { readBookingTopic, type BookingTopic } from "@/lib/booking-topics";
import { readEmployeeBand } from "@/lib/employee-band";
import { PUBLIC_BOOKING_DURATION_MINUTES } from "@/lib/consult-booking-slots";
import type { BookVerificationPayload } from "@/lib/book-verification-token";

const NOTES_MAX = 600;
const NAME_MAX = 120;
const COMPANY_MAX = 160;

export function readBookRequestBody(body: unknown):
  | { ok: true; payload: BookVerificationPayload; honeypotTriggered: false }
  | { ok: false; error: string; status: number; honeypotTriggered?: boolean } {
  const source = body && typeof body === "object" ? (body as Record<string, unknown>) : {};

  const honeypot = String(source.website ?? source.companyWebsite ?? "").trim();
  if (honeypot) {
    return { ok: false, error: "Invalid submission.", status: 400, honeypotTriggered: true };
  }

  const name = String(source.name ?? "").trim().slice(0, NAME_MAX);
  const company = String(source.company ?? source.business ?? "").trim().slice(0, COMPANY_MAX);
  const email = String(source.email ?? "").trim();
  const employeeBand = readEmployeeBand(source.employeeBand ?? source.employees);
  const topic = readBookingTopic(source.topic ?? source.interest);
  const notes = String(source.notes ?? source.message ?? "").trim().slice(0, NOTES_MAX);
  const slotStart = String(source.slotStart ?? source.slot ?? "").trim();

  if (!name) return { ok: false, error: "Enter your name.", status: 400 };
  if (!company) return { ok: false, error: "Enter your company name.", status: 400 };
  if (!isValidEmailFormat(email)) return { ok: false, error: "Enter a valid work email.", status: 400 };
  if (!isBusinessEmail(email)) {
    return {
      ok: false,
      error: "Please use your business email address (not a personal mailbox like Gmail).",
      status: 400,
    };
  }
  if (!employeeBand) return { ok: false, error: "Choose an employee count range.", status: 400 };
  if (!topic) return { ok: false, error: "Choose a primary area of interest.", status: 400 };
  if (!slotStart) return { ok: false, error: "Choose an available time.", status: 400 };

  const slotEnd = slotEndFromStart(slotStart);
  if (!slotEnd) return { ok: false, error: "Choose a valid time slot.", status: 400 };

  const payload: BookVerificationPayload = {
    name,
    company,
    email,
    employeeBand,
    topic: topic as BookingTopic,
    notes,
    slotStart,
    slotEnd,
  };

  return { ok: true, payload, honeypotTriggered: false };
}

function slotEndFromStart(slotStart: string): string | null {
  const startMs = Date.parse(slotStart);
  if (!Number.isFinite(startMs)) return null;
  return new Date(startMs + PUBLIC_BOOKING_DURATION_MINUTES * 60 * 1000).toISOString();
}