import { NextRequest, NextResponse } from "next/server";
import { loadPaidConsultForBooking } from "@/lib/consult-booking-access";
import {
  filterSlotsByBusy,
  generateCandidateSlots,
  groupSlotsByDay,
} from "@/lib/consult-booking-slots";
import { mergeIntake } from "@/lib/consult-intake-phases";
import { emptyIntake, prefillIntakeFromProfile } from "@/lib/consult-intake";
import { bookingTimezone } from "@/lib/google-calendar-config";
import { isGoogleCalendarConnected, queryFreeBusy } from "@/lib/google-calendar-client";
import { multiCompanyEnabled } from "@/lib/multi-company-flag";
import { readResultsRecord } from "@/lib/results-record";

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
  const storedResults = await readResultsRecord(record.assessmentId).catch(() => null);
  const multiActive =
    multiCompanyEnabled() &&
    storedResults?.multiCompany?.runsMultipleCompanies === "yes" &&
    (storedResults.multiCompany.companies.length ?? 0) >= 2;
  const multiCompanyContext = multiActive
    ? {
        groupId: storedResults.multiCompany!.groupId,
        companies: storedResults.multiCompany!.companies,
        routing: storedResults.multiCompany!.routing,
      }
    : null;
  const prefill = mergeIntake(emptyIntake(), {
    ...prefillIntakeFromProfile(storedResults?.profile, {
      firstName: storedResults?.firstName,
      lastName: storedResults?.lastName,
    }),
    ...(record.intake ?? {}),
  });

  if (record.bookedAt && record.bookingStart) {
    return NextResponse.json({
      ok: true,
      booked: true,
      bookingStart: record.bookingStart,
      callMinutes: quote.callMinutes,
      callLabel: quote.callLabel,
      calendarConnected: connected,
      timezone: bookingTimezone(),
      assessmentId: record.assessmentId,
      intakePrefill: prefill,
      intakeComplete: Boolean(record.intakeCompleteAt),
      followUpToken: record.intakeResumeToken,
      toolsFromAssessment: Boolean(storedResults?.systems),
      multiCompanyContext,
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
    assessmentId: record.assessmentId,
    intakePrefill: prefill,
    intakeComplete: Boolean(record.intakeCompleteAt),
    toolsFromAssessment: Boolean(storedResults?.systems),
    multiCompanyContext,
  });
}