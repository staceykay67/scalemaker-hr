"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { SubmitConsent } from "@/components/submit-consent";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { trackSiteEvent } from "@/lib/analytics";
import {
  BOOKING_TOPIC_OPTIONS,
  bookingTopicLabel,
  type BookingTopic,
} from "@/lib/booking-topics";
import { formatSlotTime } from "@/lib/consult-booking-slots";
import { EMPLOYEE_BAND_OPTIONS } from "@/lib/employee-band";
import { cn } from "@/lib/utils";

const NOTES_MAX = 600;
const DEFAULT_TZ = "America/Phoenix";

type SlotsPayload =
  | {
      ok: true;
      calendarConnected: false;
      message?: string;
    }
  | {
      ok: true;
      calendarConnected: true;
      timezone: string;
      days: Array<{ dayKey: string; label: string; slots: Array<{ start: string; end: string }> }>;
    };

type Step = "details" | "verify" | "confirmed";

export function BookForm({ initialTopic = "" }: { initialTopic?: BookingTopic | "" }) {
  const [step, setStep] = useState<Step>("details");
  const [slotsStatus, setSlotsStatus] = useState<"loading" | "ready" | "error">("loading");
  const [slotsPayload, setSlotsPayload] = useState<SlotsPayload | null>(null);
  const [selectedSlot, setSelectedSlot] = useState("");
  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [email, setEmail] = useState("");
  const [employeeBand, setEmployeeBand] = useState("");
  const [topic, setTopic] = useState<BookingTopic | "">(initialTopic);
  const [notes, setNotes] = useState("");
  const [token, setToken] = useState("");
  const [emailHint, setEmailHint] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmedStart, setConfirmedStart] = useState("");

  const visitorTimeZone = useMemo(() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || DEFAULT_TZ;
    } catch {
      return DEFAULT_TZ;
    }
  }, []);

  const bookingTimezone =
    slotsPayload && "timezone" in slotsPayload && slotsPayload.calendarConnected
      ? slotsPayload.timezone
      : DEFAULT_TZ;

  useEffect(() => {
    let cancelled = false;
    async function loadSlots() {
      try {
        const response = await fetch("/api/book/slots");
        const body = (await response.json()) as SlotsPayload & { error?: string };
        if (cancelled) return;
        if (!response.ok || !body.ok) {
          setSlotsStatus("error");
          return;
        }
        setSlotsPayload(body);
        setSlotsStatus("ready");
      } catch {
        if (!cancelled) setSlotsStatus("error");
      }
    }
    void loadSlots();
    return () => {
      cancelled = true;
    };
  }, []);

  async function requestCode(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (!selectedSlot) {
      setError("Choose an available time.");
      return;
    }
    if (!topic) {
      setError("Choose a primary area of interest.");
      return;
    }
    if (!employeeBand) {
      setError("Choose an employee count range.");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/book/request-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          company,
          email,
          employeeBand,
          topic,
          notes,
          slotStart: selectedSlot,
          website: "",
        }),
      });
      const body = (await response.json()) as {
        ok?: boolean;
        error?: string;
        token?: string;
        emailHint?: string;
      };
      if (!response.ok || !body.ok || !body.token) {
        setError(body.error || "We could not send a verification code.");
        return;
      }
      setToken(body.token);
      setEmailHint(body.emailHint ?? "your email");
      setStep("verify");
      trackSiteEvent({
        name: "booking_code_sent",
        data: { topic, employeeBand },
      });
    } catch {
      setError("We could not send a verification code. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function confirmCode(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const response = await fetch("/api/book/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, code }),
      });
      const body = (await response.json()) as {
        ok?: boolean;
        error?: string;
        bookingStart?: string;
      };
      if (!response.ok || !body.ok) {
        setError(body.error || "We could not confirm the booking.");
        return;
      }
      setConfirmedStart(body.bookingStart ?? selectedSlot);
      setStep("confirmed");
      trackSiteEvent({
        name: "booking_verified",
        data: { topic, employeeBand },
      });
    } catch {
      setError("We could not confirm the booking. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (step === "confirmed") {
    const whenArizona = confirmedStart
      ? formatSlotTime(confirmedStart, bookingTimezone)
      : "";
    const whenLocal = confirmedStart ? formatSlotTime(confirmedStart, visitorTimeZone) : "";
    return (
      <div className="rounded-xl border bg-white p-6 text-sm leading-relaxed">
        <p className="font-medium text-forest">You&apos;re booked.</p>
        <p className="mt-2 text-muted-foreground">
          We sent a confirmation to your email with calendar details.
        </p>
        {whenArizona ? (
          <ul className="mt-4 space-y-2 text-muted-foreground">
            <li>
              <span className="font-medium text-foreground">Arizona time:</span> {whenArizona}
            </li>
            <li>
              <span className="font-medium text-foreground">Your time:</span> {whenLocal}
            </li>
          </ul>
        ) : null}
        <p className="mt-4 text-muted-foreground">
          Prefer a written note instead?{" "}
          <Link href="/contact" className="font-semibold text-forest underline-offset-4 hover:underline">
            Contact us
          </Link>
          .
        </p>
      </div>
    );
  }

  if (step === "verify") {
    return (
      <form onSubmit={confirmCode} className="space-y-4">
        <p className="text-sm leading-relaxed text-muted-foreground">
          We sent a 6-digit code to {emailHint}. Enter it below to confirm your time. The code expires in
          10 minutes.
        </p>
        <div className="space-y-2">
          <Label htmlFor="verify-code">Verification code</Label>
          <Input
            id="verify-code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]*"
            maxLength={6}
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
            className="h-11 max-w-xs tracking-widest"
            required
          />
        </div>
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
        <fieldset className="flex flex-wrap gap-3" disabled={busy}>
          <Button type="submit" className="h-11 px-5 font-semibold" disabled={busy}>
            {busy ? "Confirming…" : "Confirm booking"}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-11 px-5"
            onClick={() => {
              setStep("details");
              setCode("");
              setToken("");
              setError("");
            }}
          >
            Back
          </Button>
        </fieldset>
      </form>
    );
  }

  const calendarReady =
    slotsPayload && "calendarConnected" in slotsPayload && slotsPayload.calendarConnected;
  const calendarMessage =
    slotsPayload && !slotsPayload.calendarConnected
      ? slotsPayload.message ??
        "Online scheduling is not available in this environment yet. Use the contact form instead."
      : "";

  return (
    <form onSubmit={requestCode} className="space-y-5">
      <input
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        className="sr-only"
        aria-hidden="true"
      />

      <FormGrid>
        <Field label="Name" htmlFor="book-name">
          <Input
            id="book-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            className="h-11"
            autoComplete="name"
          />
        </Field>
        <Field label="Company" htmlFor="book-company">
          <Input
            id="book-company"
            value={company}
            onChange={(event) => setCompany(event.target.value)}
            required
            className="h-11"
            autoComplete="organization"
          />
        </Field>
      </FormGrid>

      <Field label="Business email" htmlFor="book-email">
        <Input
          id="book-email"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
          className="h-11"
          autoComplete="work email"
        />
      </Field>

      <FormGrid>
        <Field label="Employee count" htmlFor="book-employees">
          <Select
            value={employeeBand || null}
            onValueChange={(value) => setEmployeeBand(value ?? "")}
            required
          >
            <SelectTrigger id="book-employees" className="h-11 w-full">
              <SelectValue placeholder="Choose a range">{employeeBand || null}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {EMPLOYEE_BAND_OPTIONS.map((option) => (
                <SelectItem key={option} value={option}>
                  {option}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label="Primary area of interest" htmlFor="book-topic">
          <Select
            value={topic || null}
            onValueChange={(value) => setTopic((value as BookingTopic) ?? "")}
            required
          >
            <SelectTrigger id="book-topic" className="h-11 w-full">
              <SelectValue placeholder="Choose one">
                {topic ? bookingTopicLabel(topic) : null}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {BOOKING_TOPIC_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </FormGrid>

      <Field label="Optional notes" htmlFor="book-notes">
        <Textarea
          id="book-notes"
          value={notes}
          maxLength={NOTES_MAX}
          onChange={(event) => setNotes(event.target.value.slice(0, NOTES_MAX))}
          className="min-h-24"
          placeholder="Anything you'd like us to know before the call (no employee names or SSNs)."
        />
        <p className="text-xs text-muted-foreground">
          {notes.length}/{NOTES_MAX}
        </p>
      </Field>

      <div className="space-y-3 rounded-xl border bg-secondary/30 p-4">
        <p className="text-sm font-medium text-forest">Choose a 30-minute time</p>
        <p className="text-xs leading-relaxed text-muted-foreground">
          Times are shown in Arizona ({bookingTimezone}) and in your local timezone (
          {visitorTimeZone}). Each slot is 30 minutes.
        </p>
        {slotsStatus === "loading" ? (
          <p className="text-sm text-muted-foreground">Loading available times…</p>
        ) : slotsStatus === "error" ? (
          <p className="text-sm text-destructive">
            We could not load times.{" "}
            <Link href="/contact" className="underline-offset-4 hover:underline">
              Contact us
            </Link>{" "}
            and we will help you schedule.
          </p>
        ) : !calendarReady ? (
          <p className="text-sm text-muted-foreground">{calendarMessage}</p>
        ) : (
          <SlotPicker
            days={slotsPayload.days}
            selected={selectedSlot}
            onSelect={setSelectedSlot}
            bookingTz={bookingTimezone}
            visitorTz={visitorTimeZone}
          />
        )}
      </div>

      <p className="text-sm leading-relaxed text-muted-foreground">
        <span className="font-medium text-foreground">What to expect on the first call:</span> a
        focused conversation about your situation, a few clarifying questions, and practical next
        steps. There is no pressure to sign up for anything on the call.
      </p>

      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      <Button
        type="submit"
        className="h-11 px-5 font-semibold"
        disabled={busy || !calendarReady || slotsStatus !== "ready"}
      >
        {busy ? "Sending code…" : "Email me a verification code"}
      </Button>
      <SubmitConsent />
    </form>
  );
}

function SlotPicker({
  days,
  selected,
  onSelect,
  bookingTz,
  visitorTz,
}: {
  days: Array<{ dayKey: string; label: string; slots: Array<{ start: string; end: string }> }>;
  selected: string;
  onSelect: (value: string) => void;
  bookingTz: string;
  visitorTz: string;
}) {
  if (!days.length) {
    return (
      <p className="text-sm text-muted-foreground">
        No open slots in the next few weeks.{" "}
        <Link href="/contact" className="underline-offset-4 hover:underline">
          Contact us
        </Link>{" "}
        and we will find a time.
      </p>
    );
  }

  return (
    <div className="max-h-80 space-y-4 overflow-y-auto pr-1">
      {days.map((day) => (
        <div key={day.dayKey}>
          <p className="text-xs font-semibold uppercase tracking-wide text-sage">{day.label}</p>
          <FormGrid className="mt-2">
            {day.slots.map((slot) => {
              const active = selected === slot.start;
              const arizona = formatSlotTime(slot.start, bookingTz);
              const local =
                visitorTz === bookingTz ? null : formatSlotTime(slot.start, visitorTz);
              return (
                <button
                  key={slot.start}
                  type="button"
                  onClick={() => onSelect(slot.start)}
                  className={cn(
                    "rounded-lg border px-3 py-2 text-left text-sm transition-colors",
                    active
                      ? "border-forest bg-[#e7eee9] font-semibold text-forest"
                      : "border-sage bg-white text-forest hover:border-forest"
                  )}
                >
                  <span className="block">{arizona}</span>
                  {local ? (
                    <span className="mt-0.5 block text-xs text-muted-foreground">{local}</span>
                  ) : null}
                </button>
              );
            })}
          </FormGrid>
        </div>
      ))}
    </div>
  );
}

function FormGrid({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={cn("grid gap-4 sm:grid-cols-2", className)}>{children}</div>;
}

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
    </div>
  );
}