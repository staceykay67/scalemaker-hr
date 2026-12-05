"use client";

import type { ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  BUDGET_OPTIONS,
  type IntakeAnswers,
  type IntakeField,
} from "@/lib/consult-intake";

export function IntakeField({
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

export function IntakeChoice({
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

export function PreBookIntakeFields({
  values,
  fields,
  setValue,
}: {
  values: IntakeAnswers;
  fields: Partial<Record<IntakeField, string>>;
  setValue: <K extends IntakeField>(key: K, value: IntakeAnswers[K]) => void;
}) {
  return (
    <section className="space-y-5 rounded-xl border bg-white p-4 sm:p-5">
      <div>
        <h2 className="font-heading text-lg font-semibold text-forest">Help Stacey prepare for your call</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          A few details now make your walkthrough more useful. Do not include Social Security numbers, employee names, or claim details.
        </p>
      </div>

      <IntakeField label="Legal business name" error={fields.legalName}>
        <Input
          value={values.legalName}
          onChange={(event) => setValue("legalName", event.target.value)}
          className="h-11"
          autoComplete="organization"
        />
      </IntakeField>
      <IntakeField
        label="Company website (optional)"
        hint="A domain is enough, such as example.com."
        error={fields.website}
      >
        <Input
          value={values.website}
          onChange={(event) => setValue("website", event.target.value)}
          className="h-11"
          autoComplete="url"
        />
      </IntakeField>
      <IntakeField label="Industry" error={fields.industry}>
        <Input value={values.industry} onChange={(event) => setValue("industry", event.target.value)} className="h-11" />
      </IntakeField>
      <IntakeField
        label="States and locations"
        hint="From your assessment when we have it. Edit if anything changed."
        error={fields.statesLocations}
      >
        <Textarea value={values.statesLocations} onChange={(event) => setValue("statesLocations", event.target.value)} />
      </IntakeField>
      <IntakeField label="Team size from your assessment" hint="Edit if the range is no longer right.">
        <Input
          value={values.sizeFromAssessment}
          onChange={(event) => setValue("sizeFromAssessment", event.target.value)}
          className="h-11"
        />
      </IntakeField>

      <fieldset className="space-y-3">
        <legend className="text-sm font-medium">Headcount today</legend>
        <div className="grid gap-3 grid-cols-2">
          {(
            [
              ["headcountFullTime", "Full-time"],
              ["headcountPartTime", "Part-time"],
              ["headcountSeasonal", "Seasonal"],
              ["headcountContractors", "Contractors"],
            ] as const
          ).map(([key, label]) => (
            <IntakeField key={key} label={label} error={fields[key]}>
              <Input
                inputMode="numeric"
                value={values[key]}
                onChange={(event) => setValue(key, event.target.value)}
                className="h-11"
              />
            </IntakeField>
          ))}
        </div>
      </fieldset>

      <IntakeField label="Who handles HR today?" error={fields.hrWho}>
        <Input value={values.hrWho} onChange={(event) => setValue("hrWho", event.target.value)} className="h-11" />
      </IntakeField>
      <IntakeField label="About how many hours a week does that take?" error={fields.hrHoursPerWeek}>
        <Input
          value={values.hrHoursPerWeek}
          onChange={(event) => setValue("hrHoursPerWeek", event.target.value)}
          className="h-11"
        />
      </IntakeField>

      <fieldset className="space-y-3">
        <legend className="text-sm font-medium">
          Any current employee-relations issue, claim, or agency matter?
        </legend>
        <p className="text-xs text-muted-foreground">Yes or no only. Do not describe it.</p>
        <div className="flex gap-4">
          <IntakeChoice
            name="employeeRelationsMatter"
            value="yes"
            current={values.employeeRelationsMatter}
            label="Yes"
            onChange={(value) => setValue("employeeRelationsMatter", value as IntakeAnswers["employeeRelationsMatter"])}
          />
          <IntakeChoice
            name="employeeRelationsMatter"
            value="no"
            current={values.employeeRelationsMatter}
            label="No"
            onChange={(value) => setValue("employeeRelationsMatter", value as IntakeAnswers["employeeRelationsMatter"])}
          />
        </div>
        {fields.employeeRelationsMatter ? (
          <p className="text-xs text-destructive">{fields.employeeRelationsMatter}</p>
        ) : null}
      </fieldset>

      <IntakeField label="What would a 90-day win look like?" error={fields.ninetyDayWin}>
        <Textarea value={values.ninetyDayWin} onChange={(event) => setValue("ninetyDayWin", event.target.value)} />
      </IntakeField>
    </section>
  );
}

export function RemainingIntakeFields({
  values,
  fields,
  setValue,
  toolsSummary,
}: {
  values: IntakeAnswers;
  fields: Partial<Record<IntakeField, string>>;
  setValue: <K extends IntakeField>(key: K, value: IntakeAnswers[K]) => void;
  toolsSummary?: string | null;
}) {
  return (
    <div className="space-y-6">
      {toolsSummary ? (
        <div className="space-y-2">
          <p className="text-sm font-medium">Payroll, HRis, and time tools in use</p>
          <p className="whitespace-pre-line rounded-lg border bg-secondary/40 px-4 py-3 text-sm leading-relaxed text-muted-foreground">
            {toolsSummary}
          </p>
        </div>
      ) : (
        <IntakeField label="Payroll, HRis, and time tools in use" error={fields.tools} hint="Name the tools, not the logins.">
          <Textarea value={values.tools} onChange={(event) => setValue("tools", event.target.value)} />
        </IntakeField>
      )}
      <IntakeField label="Turnover over the last 12 months" error={fields.turnover}>
        <Textarea value={values.turnover} onChange={(event) => setValue("turnover", event.target.value)} />
      </IntakeField>
      <IntakeField label="Roles that turn over most" error={fields.turnoverRoles} hint="Name roles, not people.">
        <Textarea value={values.turnoverRoles} onChange={(event) => setValue("turnoverRoles", event.target.value)} />
      </IntakeField>
      <IntakeField label="Open or hard-to-fill roles" error={fields.openRoles}>
        <Textarea value={values.openRoles} onChange={(event) => setValue("openRoles", event.target.value)} />
      </IntakeField>
      <IntakeField label="Hiring plans for the next 12 months" error={fields.hiringPlans}>
        <Textarea value={values.hiringPlans} onChange={(event) => setValue("hiringPlans", event.target.value)} />
      </IntakeField>

      <fieldset className="space-y-3">
        <legend className="text-sm font-medium">Does a handbook exist?</legend>
        <div className="flex flex-wrap gap-4">
          {(["yes", "no", "unsure"] as const).map((option) => (
            <IntakeChoice
              key={option}
              name="handbook"
              value={option}
              current={values.handbook}
              label={option === "unsure" ? "Not sure" : option === "yes" ? "Yes" : "No"}
              onChange={(value) => setValue("handbook", value as IntakeAnswers["handbook"])}
            />
          ))}
        </div>
        {values.handbook === "yes" ? (
          <IntakeField label="When was it last updated?" error={fields.handbookUpdated}>
            <Input
              value={values.handbookUpdated}
              onChange={(event) => setValue("handbookUpdated", event.target.value)}
              className="h-11"
            />
          </IntakeField>
        ) : null}
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="text-sm font-medium">Do job descriptions exist?</legend>
        <div className="flex flex-wrap gap-4">
          {(["yes", "no", "unsure"] as const).map((option) => (
            <IntakeChoice
              key={option}
              name="jobDescriptions"
              value={option}
              current={values.jobDescriptions}
              label={option === "unsure" ? "Not sure" : option === "yes" ? "Yes" : "No"}
              onChange={(value) => setValue("jobDescriptions", value as IntakeAnswers["jobDescriptions"])}
            />
          ))}
        </div>
        {values.jobDescriptions === "yes" ? (
          <IntakeField label="Are they current?" error={fields.jobDescriptionsCurrent}>
            <Input
              value={values.jobDescriptionsCurrent}
              onChange={(event) => setValue("jobDescriptionsCurrent", event.target.value)}
              className="h-11"
            />
          </IntakeField>
        ) : null}
      </fieldset>

      <IntakeField label="How often do managers hold 1:1s?" error={fields.oneOnOneCadence}>
        <Input value={values.oneOnOneCadence} onChange={(event) => setValue("oneOnOneCadence", event.target.value)} className="h-11" />
      </IntakeField>
      <IntakeField label="How often do performance reviews happen?" error={fields.reviewCadence}>
        <Input value={values.reviewCadence} onChange={(event) => setValue("reviewCadence", event.target.value)} className="h-11" />
      </IntakeField>
      <IntakeField label="Who inside the company will own the work?" error={fields.owners}>
        <Textarea value={values.owners} onChange={(event) => setValue("owners", event.target.value)} />
      </IntakeField>
      <IntakeField label="How many hours can those owners give?" error={fields.ownerHours}>
        <Input value={values.ownerHours} onChange={(event) => setValue("ownerHours", event.target.value)} className="h-11" />
      </IntakeField>
      <IntakeField label="Budget range for follow-on help (optional)" error={fields.budgetRange}>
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
      </IntakeField>
      <IntakeField label="Anything else we should know? (optional)" error={fields.anythingElse}>
        <Textarea value={values.anythingElse} onChange={(event) => setValue("anythingElse", event.target.value)} />
      </IntakeField>
    </div>
  );
}