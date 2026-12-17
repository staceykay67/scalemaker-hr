import { NextRequest, NextResponse } from "next/server";
import { loadPaidConsultForBooking } from "@/lib/consult-booking-access";
import { filterSlotsByBusy, generateCandidateSlots } from "@/lib/consult-booking-slots";
import { generateConsultPlanDraft, runIntakeNotifyAndDraft } from "@/lib/consult-intake-pipeline";
import { syncConsultPlanGoogleDoc } from "@/lib/consult-plan-google-doc";
import { mergeIntake } from "@/lib/consult-intake-phases";
import { validatePreBookIntake } from "@/lib/consult-intake";
import { multiCompanyEnabled } from "@/lib/multi-company-flag";
import { validateMultiCompanyIntake } from "@/lib/multi-company-intake";
import { readResultsRecord } from "@/lib/results-record";
import { clientWalkthroughDescription, prepCompanyName, prepEventDescription, prepEventTitle } from "@/lib/consult-prep-event";
import { formatAreaList } from "@/lib/plan-pricing";
import { getConsultStore } from "@/lib/consult-store";
import {
  createConsultCalendarEvent,
  createPrepCalendarEvent,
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
      followUpToken: record.intakeResumeToken,
    });
  }

  const storedResults = await readResultsRecord(record.assessmentId).catch(() => null);
  const multi =
    multiCompanyEnabled() &&
    storedResults?.multiCompany &&
    storedResults.multiCompany.companies.length >= 2
      ? storedResults.multiCompany
      : null;

  let mergedIntakeAnswers;
  if (multi && source.multiCompanyPack) {
    const validatedMulti = validateMultiCompanyIntake(
      source.multiCompanyPack,
      multi.companies,
      multi.routing.mainCompanyIndex
    );
    if (!validatedMulti.ok) {
      return NextResponse.json(
        { ok: false, error: validatedMulti.error, fields: validatedMulti.fields },
        { status: 400 }
      );
    }
    mergedIntakeAnswers = validatedMulti.legacy;
  } else {
    const validatedIntake = validatePreBookIntake(source.intake);
    if (!validatedIntake.ok) {
      return NextResponse.json(
        { ok: false, error: validatedIntake.error, fields: validatedIntake.fields },
        { status: 400 }
      );
    }
    mergedIntakeAnswers = validatedIntake.value;
  }

  const store = getConsultStore();
  const mergedIntake = mergeIntake(record.intake, mergedIntakeAnswers);
  const savedIntake = await store.saveIntake(record.assessmentId, mergedIntake);
  if (!savedIntake) {
    return NextResponse.json({ ok: false, error: "Complete payment before booking." }, { status: 409 });
  }
  const withToken = await store.ensureResumeToken(record.assessmentId);
  const working = withToken ?? savedIntake;

  if (!(await isGoogleCalendarConnected())) {
    return NextResponse.json(
      { ok: false, error: "Online booking is not available yet. We will email you to schedule." },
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

  const draftBundle = await generateConsultPlanDraft({
    record: working,
    answers: mergedIntake,
    likertSource: source,
  });
  let planDocUrl: string | null = null;
  let recordForBooking = working;
  if (draftBundle.draft) {
    const synced = await syncConsultPlanGoogleDoc({
      record: working,
      answers: mergedIntake,
      draft: draftBundle.draft,
      areaNames: quote.areaNames,
      unreadableWebsite: draftBundle.unreadableWebsite ?? null,
    });
    planDocUrl = synced?.url ?? null;
    if (synced) {
      const refreshed = await store.getByAssessmentId(working.assessmentId);
      if (refreshed) recordForBooking = refreshed;
    }
  }

  const areaList = formatAreaList(quote.areaNames);
  const eventStart = new Date(start).toISOString();
  const summary = `Scalemaker HR walkthrough - ${recordForBooking.customerName || recordForBooking.email}`;
  const description = clientWalkthroughDescription({
    assessmentId: recordForBooking.assessmentId,
    areaList,
    callLabel: quote.callLabel,
  });

  let eventId: string;
  try {
    const created = await createConsultCalendarEvent({
      start: eventStart,
      end,
      summary,
      description,
      attendeeEmail: recordForBooking.email,
    });
    eventId = created.id;
  } catch {
    return NextResponse.json(
      { ok: false, error: "We could not create the calendar event. Try again or contact us." },
      { status: 502 }
    );
  }

  let prepEventId: string | null = null;
  try {
    const prep = await createPrepCalendarEvent({
      start: eventStart,
      end,
      summary: prepEventTitle(prepCompanyName(recordForBooking, mergedIntake), areaList),
      description: prepEventDescription({
        assessmentId: recordForBooking.assessmentId,
        planDocUrl,
      }),
      assessmentId: recordForBooking.assessmentId,
    });
    prepEventId = prep.id;
  } catch {
    console.warn("Prep calendar event was not created.");
  }

  const booked = await store.bookConsult({
    assessmentId: working.assessmentId,
    bookingStart: eventStart,
    bookingEventId: eventId,
    prepEventId,
  });

  if (!booked.record) {
    return NextResponse.json({ ok: false, error: "Booking failed." }, { status: 500 });
  }

  if (!booked.booked) {
    return NextResponse.json({
      ok: true,
      alreadyBooked: true,
      bookingStart: booked.record.bookingStart,
      followUpToken: booked.record.intakeResumeToken,
    });
  }

  const notify = await runIntakeNotifyAndDraft({
    record: booked.record,
    answers: mergedIntake,
    likertSource: source,
    emailSubject: undefined,
    draftBundle,
    planDocUrl,
    skipPlanDocSync: true,
  });
  if (notify.notifyError) {
    console.warn("Post-book intake notify failed.");
  }

  return NextResponse.json({
    ok: true,
    booked: true,
    bookingStart: booked.record.bookingStart,
    followUpToken: booked.record.intakeResumeToken,
    intakeNotified: notify.notified,
  });
}