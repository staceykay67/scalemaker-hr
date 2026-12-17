"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { MultiCompanyConsultIntake } from "@/components/multi-company-consult-intake";
import { PreBookIntakeFields, focusFirstIntakeFieldError } from "@/components/consult-intake-fields";
import { ConsultRemainingIntake } from "@/components/consult-remaining-intake";
import { buttonVariants } from "@/components/ui/button";
import { emptyIntake, validatePreBookIntake, type IntakeAnswers, type IntakeField } from "@/lib/consult-intake";
import {
  emptyMultiCompanyIntakePack,
  validateMultiCompanyIntake,
  type MultiCompanyIntakePack,
} from "@/lib/multi-company-intake";
import type { AssessmentCompany } from "@/lib/multi-company-data";
import type { MultiCompanyRoutingResult } from "@/lib/multi-company-routing";
import { PREBOOK_INTAKE_FIELDS } from "@/lib/consult-intake-phases";
import { PLAN_BOOKING_NOT_CONNECTED } from "@/lib/plan-pricing";
import { cn } from "@/lib/utils";

const DEFAULT_BOOKING_TZ = "America/Phoenix";

type MultiCompanyBookingContext = {
  groupId: string;
  companies: AssessmentCompany[];
  routing: MultiCompanyRoutingResult;
};

type SlotsPayload =
  | {
      ok: true;
      booked: true;
      bookingStart: string;
      callLabel?: string;
      timezone?: string;
      assessmentId?: string;
      intakePrefill?: IntakeAnswers;
      toolsFromAssessment?: boolean;
      followUpToken?: string | null;
      multiCompanyContext?: MultiCompanyBookingContext | null;
    }
  | {
      ok: true;
      booked: false;
      calendarConnected: false;
      callLabel?: string;
    }
  | {
      ok: true;
      booked: false;
      calendarConnected: true;
      callLabel?: string;
      timezone: string;
      days: Array<{ dayKey: string; label: string; slots: Array<{ start: string; end: string }> }>;
      assessmentId?: string;
      intakePrefill?: IntakeAnswers;
      intakeComplete?: boolean;
      toolsFromAssessment?: boolean;
      followUpToken?: string | null;
      multiCompanyContext?: MultiCompanyBookingContext | null;
    };

function formatBookButtonLabel(iso: string, timeZone: string): string {
  const date = new Date(iso);
  const weekday = new Intl.DateTimeFormat("en-US", { timeZone, weekday: "short" }).format(date);
  const monthDay = new Intl.DateTimeFormat("en-US", { timeZone, month: "short", day: "numeric" }).format(date);
  const time = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
  return `Book ${weekday}, ${monthDay} at ${time}`;
}

function formatWhen(iso: string, timeZone: string): { arizona: string; local: string } {
  const date = new Date(iso);
  const arizona = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(date);
  const local = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(date);
  return { arizona, local };
}

export function ConsultBooking({
  sessionId = "",
  assessmentId = "",
}: {
  sessionId?: string;
  assessmentId?: string;
}) {
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState("");
  const [payload, setPayload] = useState<SlotsPayload | null>(null);
  const [selected, setSelected] = useState("");
  const [booking, setBooking] = useState<"idle" | "sending" | "done">("idle");
  const [intakeValues, setIntakeValues] = useState<IntakeAnswers>(emptyIntake);
  const [intakeFields, setIntakeFields] = useState<Partial<Record<IntakeField, string>>>({});
  const [assessmentIdResolved, setAssessmentIdResolved] = useState(assessmentId);
  const [followUpToken, setFollowUpToken] = useState<string | null>(null);
  const [toolsFromAssessment, setToolsFromAssessment] = useState(false);
  const [multiCompanyContext, setMultiCompanyContext] = useState<MultiCompanyBookingContext | null>(null);
  const [multiCompanyPack, setMultiCompanyPack] = useState<MultiCompanyIntakePack | null>(null);
  const [multiFieldErrors, setMultiFieldErrors] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!sessionId && !assessmentId) {
      setStatus("error");
      setError("This booking link is not valid.");
      return;
    }
    const query = new URLSearchParams();
    if (sessionId) query.set("session_id", sessionId);
    if (assessmentId) query.set("assessmentId", assessmentId);
    let cancelled = false;
    async function load() {
      try {
        const response = await fetch(`/api/consult/book/slots?${query.toString()}`);
        const body = (await response.json()) as SlotsPayload & { error?: string };
        if (cancelled) return;
        if (!response.ok || !body.ok) {
          setStatus("error");
          setError(body.error || "We could not load available times.");
          return;
        }
        setPayload(body);
        if ("intakePrefill" in body && body.intakePrefill) {
          setIntakeValues((current) => ({ ...current, ...body.intakePrefill }));
        }
        if ("assessmentId" in body && body.assessmentId) setAssessmentIdResolved(body.assessmentId);
        if ("toolsFromAssessment" in body) setToolsFromAssessment(Boolean(body.toolsFromAssessment));
        if ("followUpToken" in body && body.followUpToken) setFollowUpToken(body.followUpToken);
        if ("multiCompanyContext" in body && body.multiCompanyContext) {
          setMultiCompanyContext(body.multiCompanyContext);
          setMultiCompanyPack(emptyMultiCompanyIntakePack(body.multiCompanyContext.companies));
        } else {
          setMultiCompanyContext(null);
          setMultiCompanyPack(null);
        }
        setStatus("ready");
      } catch {
        if (!cancelled) {
          setStatus("error");
          setError("We could not load available times.");
        }
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [sessionId, assessmentId]);

  function setIntakeValue<K extends IntakeField>(key: K, value: IntakeAnswers[K]) {
    setIntakeValues((current) => ({ ...current, [key]: value }));
    setIntakeFields((current) => ({ ...current, [key]: undefined }));
  }

  async function confirmBooking() {
    if (!selected) return;
    if (multiCompanyContext && multiCompanyPack) {
      const validatedMulti = validateMultiCompanyIntake(
        multiCompanyPack,
        multiCompanyContext.companies,
        multiCompanyContext.routing.mainCompanyIndex
      );
      if (!validatedMulti.ok) {
        setMultiFieldErrors(validatedMulti.fields);
        setError(validatedMulti.error);
        return;
      }
      setMultiFieldErrors({});
    } else {
      const validated = validatePreBookIntake(intakeValues);
      if (!validated.ok) {
        setIntakeFields(validated.fields);
        setError("");
        focusFirstIntakeFieldError(validated.fields, PREBOOK_INTAKE_FIELDS);
        return;
      }
    }
    setBooking("sending");
    setError("");
    setIntakeFields({});
    try {
      const response = await fetch("/api/consult/book", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          session_id: sessionId || undefined,
          assessmentId: assessmentId || undefined,
          start: selected,
          intake: intakeValues,
          multiCompanyPack: multiCompanyPack ?? undefined,
        }),
      });
      const body = (await response.json()) as {
        ok?: boolean;
        booked?: boolean;
        alreadyBooked?: boolean;
        bookingStart?: string;
        error?: string;
        fields?: Partial<Record<IntakeField, string>>;
        followUpToken?: string;
      };
      if (!response.ok || !body.ok) {
        setBooking("idle");
        setError(body.error || "We could not book that time.");
        const nextFields = body.fields ?? {};
        setIntakeFields(nextFields);
        focusFirstIntakeFieldError(nextFields, PREBOOK_INTAKE_FIELDS);
        return;
      }
      const start = body.bookingStart ?? selected;
      if (body.followUpToken) setFollowUpToken(body.followUpToken);
      setPayload({
        ok: true,
        booked: true,
        bookingStart: start,
        callLabel: payload?.callLabel,
        timezone: payload && "timezone" in payload ? payload.timezone : undefined,
      });
      setBooking("done");
    } catch {
      setBooking("idle");
      setError("We could not book that time.");
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
      <p className="text-sm font-medium text-sage">Project-plan consult</p>
      <h1 className="mt-2 font-heading text-3xl font-bold text-forest">Book your walkthrough</h1>

      {status === "loading" ? <p className="mt-4 text-sm text-muted-foreground">Loading open times…</p> : null}
      {status === "error" ? <p className="mt-4 text-sm text-destructive">{error}</p> : null}

      {status === "ready" && payload?.booked ? (
        <BookedConfirmation
          bookingStart={payload.bookingStart}
          callLabel={payload.callLabel}
          timeZone={payload.timezone ?? DEFAULT_BOOKING_TZ}
          assessmentId={assessmentIdResolved}
          resumeToken={followUpToken}
          intakeValues={intakeValues}
          toolsFromAssessment={toolsFromAssessment}
        />
      ) : null}

      {status === "ready" && payload && !payload.booked && !payload.calendarConnected ? (
        <div className="mt-6 rounded-xl border bg-white p-5 text-sm leading-relaxed text-muted-foreground">
          <p>{PLAN_BOOKING_NOT_CONNECTED}</p>
          <p className="mt-3">
            Questions?{" "}
            <Link href="/contact" className="text-forest underline-offset-4 hover:underline">
              Contact us
            </Link>
            .
          </p>
        </div>
      ) : null}

      {status === "ready" && payload && !payload.booked && payload.calendarConnected ? (
        <>
          <div className="mt-6 space-y-6 pb-36 sm:pb-40">
            {multiCompanyContext && multiCompanyPack ? (
              <MultiCompanyConsultIntake
                companies={multiCompanyContext.companies}
                mainCompanyIndex={multiCompanyContext.routing.mainCompanyIndex}
                value={multiCompanyPack}
                onChange={setMultiCompanyPack}
                fieldErrors={multiFieldErrors}
              />
            ) : (
              <PreBookIntakeFields values={intakeValues} fields={intakeFields} setValue={setIntakeValue} />
            )}
            <p className="text-sm text-muted-foreground">
              Choose one time for your {payload.callLabel || "walkthrough"} call. Times are shown in Arizona and your
              local timezone after you book.
            </p>
            {payload.days.length === 0 ? (
              <p className="text-sm text-muted-foreground">No open slots right now. Email us to schedule.</p>
            ) : (
              <div className="space-y-5">
                {payload.days.map((day) => (
                  <section key={day.dayKey} className="rounded-xl border bg-white p-5">
                    <h2 className="font-heading text-lg font-semibold text-forest">{day.label}</h2>
                    <ul className="mt-3 flex flex-wrap gap-2">
                      {day.slots.map((slot) => {
                        const label = new Intl.DateTimeFormat("en-US", {
                          timeZone: payload.timezone,
                          hour: "numeric",
                          minute: "2-digit",
                        }).format(new Date(slot.start));
                        const active = selected === slot.start;
                        return (
                          <li key={slot.start}>
                            <button
                              type="button"
                              className={cn(
                                "rounded-md border px-3 py-2 text-sm font-medium",
                                active
                                  ? "border-forest bg-forest text-white"
                                  : "border-border bg-white text-foreground hover:border-forest"
                              )}
                              onClick={() => setSelected(slot.start)}
                            >
                              {label}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                ))}
              </div>
            )}
            {error ? <p className="text-sm text-destructive">{error}</p> : null}
          </div>
          {payload.days.length > 0 ? (
            <ConsultBookingStickyBar
              selected={selected}
              timeZone={payload.timezone}
              booking={booking}
              onConfirm={() => void confirmBooking()}
            />
          ) : null}
        </>
      ) : null}
    </div>
  );
}

function ConsultBookingStickyBar({
  selected,
  timeZone,
  booking,
  onConfirm,
}: {
  selected: string;
  timeZone: string;
  booking: "idle" | "sending" | "done";
  onConfirm: () => void;
}) {
  const hasSlot = Boolean(selected);
  const ready = hasSlot;
  const label =
    booking === "sending"
      ? "Booking…"
      : hasSlot
        ? formatBookButtonLabel(selected, timeZone)
        : "Select a time to book";

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 border-t border-forest/15 bg-white/95 shadow-[0_-8px_32px_rgba(11,66,44,0.12)] backdrop-blur-md"
      style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
    >
      <div className="mx-auto flex max-w-3xl flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-6">
        <p className="text-center text-xs font-medium text-sage sm:text-left sm:text-sm">
          {hasSlot
            ? "Required questions are marked with *."
            : "Pick a time slot above. This button stays on screen."}
        </p>
        <button
          type="button"
          disabled={!ready || booking === "sending"}
          aria-disabled={!ready || booking === "sending"}
          className={cn(
            buttonVariants(),
            "font-heading h-11 w-full shrink-0 px-5 text-sm font-semibold sm:min-w-[16rem] sm:w-auto",
            ready && booking !== "sending"
              ? "bg-forest text-white hover:bg-forest/90"
              : "cursor-not-allowed border-sage/35 bg-sage/15 text-sage hover:bg-sage/15"
          )}
          onClick={onConfirm}
        >
          {label}
        </button>
      </div>
    </div>
  );
}

function BookedConfirmation({
  bookingStart,
  callLabel,
  timeZone,
  assessmentId,
  resumeToken,
  intakeValues,
  toolsFromAssessment,
}: {
  bookingStart: string;
  callLabel?: string;
  timeZone: string;
  assessmentId: string;
  resumeToken: string | null;
  intakeValues: IntakeAnswers;
  toolsFromAssessment: boolean;
}) {
  const when = formatWhen(bookingStart, timeZone);
  return (
    <div className="mt-6 space-y-6">
      <div className="space-y-4 rounded-xl border bg-white p-5 text-sm leading-relaxed text-muted-foreground">
        <h2 className="font-heading text-xl font-semibold text-forest">You&apos;re booked</h2>
        <p>
          {callLabel ? `Your ${callLabel} walkthrough is scheduled.` : "Your walkthrough is scheduled."}
        </p>
        <p>
          <span className="font-medium text-foreground">Arizona time:</span> {when.arizona}
        </p>
        <p>
          <span className="font-medium text-foreground">Your local time:</span> {when.local}
        </p>
        <p>
          To reschedule,{" "}
          <Link href="/contact" className="text-forest underline-offset-4 hover:underline">
            contact us
          </Link>
          .
        </p>
      </div>
      {assessmentId ? (
        <div className="rounded-xl border bg-white p-5">
          <ConsultRemainingIntake
            assessmentId={assessmentId}
            resumeToken={resumeToken}
            initialValues={intakeValues}
            toolsFromAssessment={toolsFromAssessment}
          />
        </div>
      ) : null}
    </div>
  );
}