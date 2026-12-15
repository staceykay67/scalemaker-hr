"use client";

import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { ConsultWebsiteIntakeSection } from "@/components/consult-website-intake-section";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { TurnoverIntakeFields } from "@/components/consult-intake-fields";
import { loadConsultContext } from "@/lib/consult-browser";
import {
  BUDGET_OPTIONS,
  emptyIntake,
  intakeTurnoverCompaniesFromStored,
  prefillIntakeFromProfile,
  type IntakeAnswers,
  type IntakeField,
} from "@/lib/consult-intake";
import type { StoredMultiCompany } from "@/lib/results-record";
import {
  resolveSingleCompanyTurnoverHeadcount,
  type TurnoverValidationCompanies,
} from "@/lib/turnover-intake";
import { loadResults } from "@/lib/storage";
import { readSystemsAnswers } from "@/lib/systems-data";
import { mappedToolsSummary } from "@/lib/systems-score";

function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <label className="block space-y-2 text-sm font-medium">
      <span>{label}</span>
      {hint ? <span className="block text-xs font-normal text-muted-foreground">{hint}</span> : null}
      {children}
      {error ? <span className="block text-xs font-normal text-destructive">{error}</span> : null}
    </label>
  );
}

function Choice({
  name,
  value,
  current,
  label,
  onChange,
}: {
  name: string;
  value: string;
  current: string;
  label: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm font-normal">
      <input
        type="radio"
        name={name}
        value={value}
        checked={current === value}
        onChange={() => onChange(value)}
      />
      {label}
    </label>
  );
}

export function ConsultIntakeForm({ initialAssessmentId = "" }: { initialAssessmentId?: string }) {
  const [assessmentId, setAssessmentId] = useState(initialAssessmentId);
  const [values, setValues] = useState<IntakeAnswers>({
    ...emptyIntake(),
    employeeRelationsMatter: "" as IntakeAnswers["employeeRelationsMatter"],
  });
  const [ready, setReady] = useState(false);
  const [fields, setFields] = useState<Partial<Record<IntakeField, string>>>({});
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState("");
  const [toolsSummary, setToolsSummary] = useState<string | null>(null);
  const [bookingPath, setBookingPath] = useState<string | null>(null);
  const [booked, setBooked] = useState(false);
  const [multiCompanyCompanies, setMultiCompanyCompanies] =
    useState<TurnoverValidationCompanies | null>(null);
  const [turnoverHeadcountContext, setTurnoverHeadcountContext] = useState<{
    profile?: Record<string, string> | null;
    resultsCompanies?: TurnoverValidationCompanies | null;
  } | null>(null);

  const singleCompanyHeadcount = useMemo(
    () => resolveSingleCompanyTurnoverHeadcount(values, turnoverHeadcountContext ?? undefined),
    [values, turnoverHeadcountContext]
  );

  useEffect(() => {
    if (!assessmentId) return;
    let cancelled = false;
    void (async () => {
      try {
        const response = await fetch(
          `/api/consult/session?assessmentId=${encodeURIComponent(assessmentId)}`
        );
        const body = (await response.json()) as {
          paid?: boolean;
          bookingPath?: string | null;
          booked?: boolean;
          calendarConnected?: boolean;
        };
        if (cancelled || !body.paid) return;
        setBooked(Boolean(body.booked));
        if (!body.booked && body.calendarConnected && body.bookingPath) {
          setBookingPath(body.bookingPath);
        }
      } catch {
        // Intake still works without booking banner.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [assessmentId]);

  useEffect(() => {
    const record = loadResults();
    const context = loadConsultContext();
    const recordId = record?.submissionId?.trim() ?? "";
    const nextId = initialAssessmentId || recordId || context?.assessmentId || "";
    const sameAssessment = !initialAssessmentId || !recordId || initialAssessmentId === recordId;
    if (sameAssessment && record) {
      setValues((current) => ({
        ...current,
        ...prefillIntakeFromProfile(record.profile, record.contact),
      }));
      if (record.systemsSubmittedAt && record.systems) {
        setToolsSummary(mappedToolsSummary(record.systems));
      }
    }
    setAssessmentId(nextId);
    setReady(true);
    if (!nextId) return;
    let cancelled = false;
    void fetch(`/api/results-record?submission=${encodeURIComponent(nextId)}`)
      .then(async (response) => {
        if (!response.ok) return null;
        return (await response.json()) as {
          record?: { systems?: unknown; multiCompany?: StoredMultiCompany; profile?: Record<string, string> };
        };
      })
      .then((body) => {
        if (cancelled) return;
        const record = body?.record;
        const systems = readSystemsAnswers(record?.systems);
        if (systems) setToolsSummary(mappedToolsSummary(systems));
        const multi = record?.multiCompany;
        setMultiCompanyCompanies(
          multi?.runsMultipleCompanies === "yes"
            ? intakeTurnoverCompaniesFromStored(multi)
            : null
        );
        setTurnoverHeadcountContext({
          profile: record?.profile ?? null,
          resultsCompanies: multi?.companies ?? null,
        });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [initialAssessmentId]);

  function setValue<K extends IntakeField>(key: K, value: IntakeAnswers[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    setFields((current) => ({ ...current, [key]: undefined }));
    if (status !== "sending" && status !== "sent") setStatus("idle");
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("sending");
    setError("");
    setFields({});
    try {
      const response = await fetch("/api/consult/intake", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          assessmentId,
          intake: values,
          likert: loadResults()?.likert,
          risks: loadResults()?.risks,
        }),
      });
      const body = (await response.json()) as {
        ok?: boolean;
        error?: string;
        fields?: Partial<Record<IntakeField, string>>;
        saved?: boolean;
      };
      if (!response.ok || !body.ok) {
        setStatus("error");
        setError(body.error || "We couldn't send the Business Profile. Please try again.");
        setFields(body.fields ?? {});
        return;
      }
      setStatus("sent");
    } catch {
      setStatus("error");
      setError("We couldn't send the Business Profile. Please try again.");
    }
  }

  if (!ready) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-sm text-muted-foreground">
        Preparing the Business Profile…
      </div>
    );
  }

  if (status === "sent") {
    return (
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
        <h1 className="font-heading text-3xl font-bold text-forest">Business Profile received</h1>
        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
          We have your Business Profile. You do not need to do anything else before the walkthrough.
        </p>
        {bookingPath && !booked ? (
          <Link
            href={bookingPath}
            className="mt-4 inline-block text-sm font-semibold text-forest underline-offset-4 hover:underline"
          >
            Book your walkthrough
          </Link>
        ) : null}
        <Link href="/" className="mt-6 inline-block text-sm font-semibold text-forest underline-offset-4 hover:underline">
          Return home
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="mx-auto max-w-3xl space-y-8 px-4 py-8 sm:px-6 sm:py-12">
      <div>
        <p className="text-sm font-medium text-sage">Project-plan consult</p>
        <h1 className="mt-2 font-heading text-3xl font-bold text-forest">Business Profile for your 90-day plan</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          About 15 questions, under 10 minutes. Do not include Social Security numbers, employee
          names, medical information, or details of a claim or agency matter.
        </p>
        {bookingPath && !booked ? (
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            Haven&apos;t scheduled your walkthrough yet?{" "}
            <Link href={bookingPath} className="font-semibold text-forest underline-offset-4 hover:underline">
              Pick a time
            </Link>
            .
          </p>
        ) : null}
      </div>

      <Field label="1. Legal name" error={fields.legalName}>
        <Input value={values.legalName} onChange={(event) => setValue("legalName", event.target.value)} className="h-11" autoComplete="name" />
      </Field>
      <Field
        label="Company website (optional)"
        error={fields.website}
        hint="A domain is enough, such as example.com. You can leave this blank."
      >
        <ConsultWebsiteIntakeSection
          value={values.website}
          noWebsite={values.noWebsite}
          onWebsiteChange={(value) => setValue("website", value)}
          onNoWebsiteChange={(checked) => {
            setValue("noWebsite", checked);
            if (checked) setValue("website", "");
          }}
          error={fields.website}
        />
      </Field>
      <Field label="2. Industry" error={fields.industry}>
        <Input value={values.industry} onChange={(event) => setValue("industry", event.target.value)} className="h-11" />
      </Field>
      <Field
        label="3. States and locations"
        error={fields.statesLocations}
        hint="Prefilled from your assessment when this browser still has it."
      >
        <Textarea value={values.statesLocations} onChange={(event) => setValue("statesLocations", event.target.value)} />
      </Field>
      <Field label="Size from your assessment" hint="Edit this if the range is no longer right.">
        <Input value={values.sizeFromAssessment} onChange={(event) => setValue("sizeFromAssessment", event.target.value)} className="h-11" />
      </Field>

      <fieldset className="space-y-3">
        <legend className="text-sm font-medium">4. Headcount split</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Full-time" error={fields.headcountFullTime}>
            <Input inputMode="numeric" value={values.headcountFullTime} onChange={(event) => setValue("headcountFullTime", event.target.value)} className="h-11" />
          </Field>
          <Field label="Part-time" error={fields.headcountPartTime}>
            <Input inputMode="numeric" value={values.headcountPartTime} onChange={(event) => setValue("headcountPartTime", event.target.value)} className="h-11" />
          </Field>
          <Field label="Seasonal" error={fields.headcountSeasonal}>
            <Input inputMode="numeric" value={values.headcountSeasonal} onChange={(event) => setValue("headcountSeasonal", event.target.value)} className="h-11" />
          </Field>
          <Field label="Contractors" error={fields.headcountContractors}>
            <Input inputMode="numeric" value={values.headcountContractors} onChange={(event) => setValue("headcountContractors", event.target.value)} className="h-11" />
          </Field>
        </div>
      </fieldset>

      <Field label="5. Who handles HR today?" error={fields.hrWho}>
        <Input value={values.hrWho} onChange={(event) => setValue("hrWho", event.target.value)} className="h-11" />
      </Field>
      <Field label="About how many hours a week does that take?" error={fields.hrHoursPerWeek}>
        <Input value={values.hrHoursPerWeek} onChange={(event) => setValue("hrHoursPerWeek", event.target.value)} className="h-11" />
      </Field>
      {toolsSummary ? (
        <div className="space-y-2">
          <p className="text-sm font-medium">6. Payroll, HRis, and time tools in use</p>
          <p className="whitespace-pre-line rounded-lg border bg-secondary/40 px-4 py-3 text-sm leading-relaxed text-muted-foreground">
            {toolsSummary}
          </p>
        </div>
      ) : (
        <Field label="6. Payroll, HRis, and time tools in use" error={fields.tools} hint="Name the tools, not the logins.">
          <Textarea value={values.tools} onChange={(event) => setValue("tools", event.target.value)} />
        </Field>
      )}
      <TurnoverIntakeFields
        values={values}
        fields={fields}
        setValue={setValue}
        multiCompanyCompanies={multiCompanyCompanies}
        singleCompanyHeadcount={singleCompanyHeadcount}
      />
      <Field label="Roles that turn over most" error={fields.turnoverRoles} hint="Name roles, not people.">
        <Textarea value={values.turnoverRoles} onChange={(event) => setValue("turnoverRoles", event.target.value)} />
      </Field>
      <Field label="8. Open or hard-to-fill roles" error={fields.openRoles} hint="Roles only. No candidate names.">
        <Textarea value={values.openRoles} onChange={(event) => setValue("openRoles", event.target.value)} />
      </Field>
      <Field label="Hiring plans for the next 12 months" error={fields.hiringPlans}>
        <Textarea value={values.hiringPlans} onChange={(event) => setValue("hiringPlans", event.target.value)} />
      </Field>

      <fieldset className="space-y-3">
        <legend className="text-sm font-medium">9. Does a handbook exist?</legend>
        <div className="flex flex-wrap gap-4">
          <Choice name="handbook" value="yes" current={values.handbook} label="Yes" onChange={(value) => setValue("handbook", value as IntakeAnswers["handbook"])} />
          <Choice name="handbook" value="no" current={values.handbook} label="No" onChange={(value) => setValue("handbook", value as IntakeAnswers["handbook"])} />
          <Choice name="handbook" value="unsure" current={values.handbook} label="Not sure" onChange={(value) => setValue("handbook", value as IntakeAnswers["handbook"])} />
        </div>
        {fields.handbook ? <p className="text-xs text-destructive">{fields.handbook}</p> : null}
        {values.handbook === "yes" ? (
          <Field label="When was it last updated?" error={fields.handbookUpdated}>
            <Input value={values.handbookUpdated} onChange={(event) => setValue("handbookUpdated", event.target.value)} className="h-11" />
          </Field>
        ) : null}
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="text-sm font-medium">10. Do job descriptions exist?</legend>
        <div className="flex flex-wrap gap-4">
          <Choice name="jobDescriptions" value="yes" current={values.jobDescriptions} label="Yes" onChange={(value) => setValue("jobDescriptions", value as IntakeAnswers["jobDescriptions"])} />
          <Choice name="jobDescriptions" value="no" current={values.jobDescriptions} label="No" onChange={(value) => setValue("jobDescriptions", value as IntakeAnswers["jobDescriptions"])} />
          <Choice name="jobDescriptions" value="unsure" current={values.jobDescriptions} label="Not sure" onChange={(value) => setValue("jobDescriptions", value as IntakeAnswers["jobDescriptions"])} />
        </div>
        {fields.jobDescriptions ? <p className="text-xs text-destructive">{fields.jobDescriptions}</p> : null}
        {values.jobDescriptions === "yes" ? (
          <Field label="Are they current?" error={fields.jobDescriptionsCurrent}>
            <Input value={values.jobDescriptionsCurrent} onChange={(event) => setValue("jobDescriptionsCurrent", event.target.value)} className="h-11" placeholder="Current, out of date, or mixed" />
          </Field>
        ) : null}
      </fieldset>

      <Field label="11. How often do managers hold 1:1s?" error={fields.oneOnOneCadence}>
        <Input value={values.oneOnOneCadence} onChange={(event) => setValue("oneOnOneCadence", event.target.value)} className="h-11" />
      </Field>
      <Field label="How often do performance reviews happen?" error={fields.reviewCadence}>
        <Input value={values.reviewCadence} onChange={(event) => setValue("reviewCadence", event.target.value)} className="h-11" />
      </Field>

      <fieldset className="space-y-3">
        <legend className="text-sm font-medium">
          12. Is there a current employee-relations issue, claim, or agency matter?
        </legend>
        <p className="text-xs text-muted-foreground">Yes or no only. Do not describe it.</p>
        <div className="flex gap-4">
          <Choice name="employeeRelationsMatter" value="yes" current={values.employeeRelationsMatter} label="Yes" onChange={(value) => setValue("employeeRelationsMatter", value as IntakeAnswers["employeeRelationsMatter"])} />
          <Choice name="employeeRelationsMatter" value="no" current={values.employeeRelationsMatter} label="No" onChange={(value) => setValue("employeeRelationsMatter", value as IntakeAnswers["employeeRelationsMatter"])} />
        </div>
        {fields.employeeRelationsMatter ? <p className="text-xs text-destructive">{fields.employeeRelationsMatter}</p> : null}
      </fieldset>

      <Field label="13. What does a 90-day win look like?" error={fields.ninetyDayWin}>
        <Textarea value={values.ninetyDayWin} onChange={(event) => setValue("ninetyDayWin", event.target.value)} />
      </Field>
      <Field label="14. Who inside the company will own the work?" error={fields.owners} hint="Roles or your own leadership names are fine. Not employee names.">
        <Textarea value={values.owners} onChange={(event) => setValue("owners", event.target.value)} />
      </Field>
      <Field label="How many hours can those owners give?" error={fields.ownerHours}>
        <Input value={values.ownerHours} onChange={(event) => setValue("ownerHours", event.target.value)} className="h-11" />
      </Field>
      <Field label="15. Budget range for follow-on help (optional)" error={fields.budgetRange}>
        <select
          className="h-11 w-full rounded-lg border border-input bg-white px-3 text-sm font-normal"
          value={values.budgetRange}
          onChange={(event) => setValue("budgetRange", event.target.value)}
        >
          <option value="">Leave blank</option>
          {BUDGET_OPTIONS.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Anything else we should know? (optional)" error={fields.anythingElse}>
        <Textarea value={values.anythingElse} onChange={(event) => setValue("anythingElse", event.target.value)} />
      </Field>

      {error ? (
        <p role="alert" className="rounded-lg border border-destructive/30 bg-white px-4 py-3 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <Button type="submit" className="h-11 px-5 font-semibold" disabled={status === "sending" || !assessmentId}>
        {status === "sending" ? "Sending Business Profile…" : "Send Business Profile"}
      </Button>
      {!assessmentId ? (
        <p className="text-sm text-muted-foreground">
          This form needs the assessment id from your payment confirmation.{" "}
          <Link href="/assessment/results" className="text-forest underline-offset-4 hover:underline">
            Return to your results
          </Link>
          .
        </p>
      ) : null}
    </form>
  );
}
