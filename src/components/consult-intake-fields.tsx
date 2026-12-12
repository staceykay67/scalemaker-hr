"use client";

import type { ReactNode } from "react";
import { ConsultWebsiteIntakeSection } from "@/components/consult-website-intake-section";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  BUDGET_OPTIONS,
  INTAKE_SKIPPED_ANSWER,
  isSkippedIntakeAnswer,
  type IntakeAnswers,
  type IntakeField,
} from "@/lib/consult-intake";
import {
  formatTurnoverPercentLine,
  isLegacyTurnoverAnswer,
  TURNOVER_LEAVERS_HINT,
  TURNOVER_LEAVERS_LABEL,
  resolveSingleCompanyTurnoverHeadcount,
  turnoverPercentFromStrings,
  weightedCombinedTurnoverPercent,
  type ResolvedTurnoverHeadcount,
  type TurnoverValidationCompanies,
} from "@/lib/turnover-intake";
import {
  PREBOOK_INTAKE_FIELDS,
  REMAINING_INTAKE_FIELD_ORDER,
} from "@/lib/consult-intake-phases";

export function focusFirstIntakeFieldError(
  fields: Partial<Record<IntakeField, string>>,
  fieldOrder: readonly IntakeField[] = [...PREBOOK_INTAKE_FIELDS, ...REMAINING_INTAKE_FIELD_ORDER]
) {
  for (const key of fieldOrder) {
    if (!fields[key]) continue;
    const root = document.querySelector(`[data-intake-field="${key}"]`);
    if (!root) continue;
    root.scrollIntoView({ behavior: "smooth", block: "center" });
    const focusable = root.querySelector<HTMLElement>(
      "input:not([type='hidden']), textarea, select, button[type='button']"
    );
    focusable?.focus();
    break;
  }
}

export function IntakeSkippableTextFollowUp({
  label,
  fieldKey,
  error,
  value,
  onChange,
  onSkip,
  inputClassName,
  placeholder,
}: {
  label: string;
  fieldKey: IntakeField;
  error?: string;
  value: string;
  onChange: (value: string) => void;
  onSkip: () => void;
  inputClassName?: string;
  placeholder?: string;
}) {
  const skipped = isSkippedIntakeAnswer(value);
  const labelId = `intake-label-${fieldKey}`;
  return (
    <div className="space-y-2" data-intake-field={fieldKey}>
      <p id={labelId} className="text-sm font-medium">
        {label}
        <span aria-hidden="true" className="text-destructive">
          {" "}
          *
        </span>
        <span className="sr-only"> (required, or skip)</span>
      </p>
      {skipped ? (
        <p className="text-sm text-muted-foreground" aria-labelledby={labelId}>
          Skipped
        </p>
      ) : (
        <Input
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className={inputClassName ?? "h-11"}
          placeholder={placeholder}
          aria-required="true"
          aria-invalid={error ? true : undefined}
          aria-labelledby={labelId}
        />
      )}
      {error ? (
        <p className="text-xs text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {skipped ? (
          <Button type="button" variant="outline" size="sm" className="h-9" onClick={() => onChange("")}>
            Add an answer
          </Button>
        ) : (
          <Button type="button" variant="outline" size="sm" className="h-9" onClick={onSkip}>
            Skip
          </Button>
        )}
      </div>
    </div>
  );
}

export function IntakeField({
  label,
  hint,
  error,
  required,
  optional,
  fieldKey,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  optional?: boolean;
  fieldKey?: IntakeField;
  children: ReactNode;
}) {
  const labelId = fieldKey ? `intake-label-${fieldKey}` : undefined;
  return (
    <h3 className="block space-y-2 text-sm font-medium" data-intake-field={fieldKey}>
      <span id={labelId}>
        {label}
        {required ? (
          <>
            <span aria-hidden="true" className="text-destructive">
              {" "}
              *
            </span>
            <span className="sr-only"> (required)</span>
          </>
        ) : null}
        {optional ? <span className="font-normal text-muted-foreground"> (optional)</span> : null}
      </span>
      {hint ? <span className="block text-xs font-normal text-muted-foreground">{hint}</span> : null}
      {children}
      {error ? (
        <span className="block text-xs font-normal text-destructive" role="alert">
          {error}
        </span>
      ) : null}
    </h3>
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
        <h2 className="font-heading text-lg font-semibold text-forest">Help us prepare for your call</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          A few details now make your walkthrough more useful. Do not include Social Security numbers, employee names, or claim details.
        </p>
        <p className="mt-2 text-xs text-muted-foreground">
          <span aria-hidden="true" className="text-destructive">
            *
          </span>{" "}
          Required
        </p>
      </div>

      <IntakeField label="Legal business name" required fieldKey="legalName" error={fields.legalName}>
        <Input
          value={values.legalName}
          onChange={(event) => setValue("legalName", event.target.value)}
          className="h-11"
          autoComplete="organization"
          required
          aria-required="true"
          aria-invalid={fields.legalName ? true : undefined}
          aria-labelledby="intake-label-legalName"
        />
      </IntakeField>
      <IntakeField
        label="Company website"
        optional
        fieldKey="website"
        hint="A domain is enough, such as example.com."
        error={fields.website}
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
          labelId="intake-label-website"
          describedById="intake-label-website"
        />
      </IntakeField>
      <IntakeField label="Industry" required fieldKey="industry" error={fields.industry}>
        <Input
          value={values.industry}
          onChange={(event) => setValue("industry", event.target.value)}
          className="h-11"
          required
          aria-required="true"
          aria-invalid={fields.industry ? true : undefined}
          aria-labelledby="intake-label-industry"
        />
      </IntakeField>
      <IntakeField
        label="States and locations"
        required
        fieldKey="statesLocations"
        hint="From your assessment when we have it. Edit if anything changed."
        error={fields.statesLocations}
      >
        <Textarea
          value={values.statesLocations}
          onChange={(event) => setValue("statesLocations", event.target.value)}
          required
          aria-required="true"
          aria-invalid={fields.statesLocations ? true : undefined}
          aria-labelledby="intake-label-statesLocations"
        />
      </IntakeField>
      <IntakeField
        label="Team size from your assessment"
        optional
        fieldKey="sizeFromAssessment"
        hint="Edit if the range is no longer right."
      >
        <Input
          value={values.sizeFromAssessment}
          onChange={(event) => setValue("sizeFromAssessment", event.target.value)}
          className="h-11"
          aria-labelledby="intake-label-sizeFromAssessment"
        />
      </IntakeField>

      <fieldset className="space-y-3">
        <legend className="text-sm font-medium">
          Headcount today<span className="text-destructive"> *</span>
          <span className="sr-only"> (required)</span>
        </legend>
        <div className="grid gap-3 grid-cols-2">
          {(
            [
              ["headcountFullTime", "Full-time"],
              ["headcountPartTime", "Part-time"],
              ["headcountSeasonal", "Seasonal"],
              ["headcountContractors", "Contractors"],
            ] as const
          ).map(([key, label]) => (
            <IntakeField key={key} label={label} required fieldKey={key} error={fields[key]}>
              <Input
                inputMode="numeric"
                value={values[key]}
                onChange={(event) => setValue(key, event.target.value)}
                className="h-11"
                required
                aria-required="true"
                aria-invalid={fields[key] ? true : undefined}
                aria-labelledby={`intake-label-${key}`}
              />
            </IntakeField>
          ))}
        </div>
      </fieldset>

      <IntakeField label="Who handles HR today?" required fieldKey="hrWho" error={fields.hrWho}>
        <Input
          value={values.hrWho}
          onChange={(event) => setValue("hrWho", event.target.value)}
          className="h-11"
          required
          aria-required="true"
          aria-invalid={fields.hrWho ? true : undefined}
          aria-labelledby="intake-label-hrWho"
        />
      </IntakeField>
      <IntakeField
        label="About how many hours a week does that take?"
        required
        fieldKey="hrHoursPerWeek"
        error={fields.hrHoursPerWeek}
      >
        <Input
          value={values.hrHoursPerWeek}
          onChange={(event) => setValue("hrHoursPerWeek", event.target.value)}
          className="h-11"
          required
          aria-required="true"
          aria-invalid={fields.hrHoursPerWeek ? true : undefined}
          aria-labelledby="intake-label-hrHoursPerWeek"
        />
      </IntakeField>

      <fieldset className="space-y-3" data-intake-field="employeeRelationsMatter">
        <legend id="intake-label-employeeRelationsMatter" className="text-sm font-medium">
          Any current employee-relations issue, claim, or agency matter?
          <span className="text-destructive"> *</span>
          <span className="sr-only"> (required)</span>
        </legend>
        <p className="text-xs text-muted-foreground">Yes or no only. Do not describe it.</p>
        <div className="flex gap-4" role="radiogroup" aria-required="true" aria-labelledby="intake-label-employeeRelationsMatter">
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
          <p className="text-xs text-destructive" role="alert">
            {fields.employeeRelationsMatter}
          </p>
        ) : null}
      </fieldset>

      <IntakeField label="What would a 90-day win look like?" required fieldKey="ninetyDayWin" error={fields.ninetyDayWin}>
        <Textarea
          value={values.ninetyDayWin}
          onChange={(event) => setValue("ninetyDayWin", event.target.value)}
          required
          aria-required="true"
          aria-invalid={fields.ninetyDayWin ? true : undefined}
          aria-labelledby="intake-label-ninetyDayWin"
        />
      </IntakeField>
    </section>
  );
}

function legacyTurnover(values: IntakeAnswers): boolean {
  return isLegacyTurnoverAnswer(values.turnover, values.turnoverLeavers);
}

export function TurnoverIntakeFields({
  values,
  fields,
  setValue,
  multiCompanyCompanies,
  singleCompanyHeadcount,
}: {
  values: IntakeAnswers;
  fields: Partial<Record<IntakeField, string>>;
  setValue: <K extends IntakeField>(key: K, value: IntakeAnswers[K]) => void;
  multiCompanyCompanies?: TurnoverValidationCompanies | null;
  singleCompanyHeadcount?: ResolvedTurnoverHeadcount | null;
}) {
  const companies =
    multiCompanyCompanies && multiCompanyCompanies.length >= 2 ? multiCompanyCompanies : null;

  if (legacyTurnover(values)) {
    return (
      <IntakeField
        label="Turnover over the last 12 months"
        fieldKey="turnover"
        error={fields.turnover}
        hint="Your earlier answer is shown below. You can update it to a whole number if you prefer."
      >
        <Textarea
          value={values.turnover}
          onChange={(event) => setValue("turnover", event.target.value)}
          aria-invalid={fields.turnover ? true : undefined}
          aria-labelledby="intake-label-turnover"
        />
      </IntakeField>
    );
  }

  if (companies) {
    const map = values.turnoverLeaversByCompany ?? {};
    const combinedRaw = weightedCombinedTurnoverPercent(companies, map);
    const combinedLine = combinedRaw
      ? formatTurnoverPercentLine(Number(combinedRaw))
      : "";
    return (
      <div className="space-y-4" data-intake-field="turnoverLeavers">
        <BadgeLegend
          fieldKey="turnoverLeavers"
          error={fields.turnoverLeavers}
          label={TURNOVER_LEAVERS_LABEL}
          hint={TURNOVER_LEAVERS_HINT}
        />
        {companies.map((company) => {
          const key = String(company.companyIndex);
          const count = map[key] ?? "";
          const pct = turnoverPercentFromStrings(count, company.fullTime, company.partTime);
          const pctLine = pct ? formatTurnoverPercentLine(Number(pct)) : "";
          return (
            <div key={key} className="space-y-2" data-intake-field={`turnover-company-${key}`}>
              <p className="text-sm font-medium" id={`intake-label-turnover-company-${key}`}>
                {company.name || `Company ${key}`}
              </p>
              <Input
                inputMode="numeric"
                value={count}
                onChange={(event) => {
                  const next = { ...map, [key]: event.target.value };
                  setValue("turnoverLeaversByCompany", next);
                }}
                className="h-11"
                aria-label={company.name || `Company ${key}`}
                aria-labelledby={`intake-label-turnover-company-${key}`}
                aria-invalid={fields.turnoverLeavers ? true : undefined}
              />
              {pctLine ? (
                <p className="text-xs text-muted-foreground">{pctLine}</p>
              ) : count.trim() && headcountZero(company) ? (
                <p className="text-xs text-muted-foreground">We need headcount to estimate turnover %.</p>
              ) : null}
            </div>
          );
        })}
        {combinedLine ? (
          <p className="text-sm text-muted-foreground">
            Combined across companies: {combinedLine}
          </p>
        ) : null}
      </div>
    );
  }

  const resolved =
    singleCompanyHeadcount ?? resolveSingleCompanyTurnoverHeadcount(values);
  const pct = resolved
    ? turnoverPercentFromStrings(
        values.turnoverLeavers,
        resolved.fullTime,
        resolved.partTime
      )
    : "";
  const pctLine = pct ? formatTurnoverPercentLine(Number(pct)) : "";

  return (
    <IntakeField
      label={TURNOVER_LEAVERS_LABEL}
      fieldKey="turnoverLeavers"
      error={fields.turnoverLeavers}
      hint={TURNOVER_LEAVERS_HINT}
    >
      <Input
        inputMode="numeric"
        value={values.turnoverLeavers}
        onChange={(event) => setValue("turnoverLeavers", event.target.value)}
        className="h-11"
        aria-invalid={fields.turnoverLeavers ? true : undefined}
        aria-labelledby="intake-label-turnoverLeavers"
      />
      {pctLine ? <p className="text-xs text-muted-foreground">{pctLine}</p> : null}
    </IntakeField>
  );
}

function headcountZero(
  company: Pick<TurnoverValidationCompanies[number], "fullTime" | "partTime">
): boolean {
  const ft = Number(company.fullTime) || 0;
  const pt = Number(company.partTime) || 0;
  return ft + pt <= 0;
}

function BadgeLegend({
  label,
  hint,
  error,
  fieldKey,
}: {
  label: string;
  hint?: string;
  error?: string;
  fieldKey?: IntakeField;
}) {
  const labelId = fieldKey ? `intake-label-${fieldKey}` : undefined;
  return (
    <>
      <p id={labelId} className="text-sm font-medium">
        {label}
        <span aria-hidden="true" className="text-destructive">
          {" "}
          *
        </span>
      </p>
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      {error ? (
        <p className="text-xs text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </>
  );
}

export function RemainingIntakeFields({
  values,
  fields,
  setValue,
  toolsSummary,
  multiCompanyCompanies,
  singleCompanyHeadcount,
}: {
  values: IntakeAnswers;
  fields: Partial<Record<IntakeField, string>>;
  setValue: <K extends IntakeField>(key: K, value: IntakeAnswers[K]) => void;
  toolsSummary?: string | null;
  multiCompanyCompanies?: TurnoverValidationCompanies | null;
  singleCompanyHeadcount?: ResolvedTurnoverHeadcount | null;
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
        <IntakeField
          label="Payroll, HRis, and time tools in use"
          fieldKey="tools"
          error={fields.tools}
          hint="Name the tools, not the logins."
        >
          <Textarea
            value={values.tools}
            onChange={(event) => setValue("tools", event.target.value)}
            aria-invalid={fields.tools ? true : undefined}
            aria-labelledby="intake-label-tools"
          />
        </IntakeField>
      )}
      <TurnoverIntakeFields
        values={values}
        fields={fields}
        setValue={setValue}
        multiCompanyCompanies={multiCompanyCompanies}
        singleCompanyHeadcount={singleCompanyHeadcount}
      />
      <IntakeField
        label="Roles that turn over most"
        fieldKey="turnoverRoles"
        error={fields.turnoverRoles}
        hint="Name roles, not people."
      >
        <Textarea
          value={values.turnoverRoles}
          onChange={(event) => setValue("turnoverRoles", event.target.value)}
          aria-invalid={fields.turnoverRoles ? true : undefined}
          aria-labelledby="intake-label-turnoverRoles"
        />
      </IntakeField>
      <IntakeField label="Open or hard-to-fill roles" fieldKey="openRoles" error={fields.openRoles}>
        <Textarea
          value={values.openRoles}
          onChange={(event) => setValue("openRoles", event.target.value)}
          aria-invalid={fields.openRoles ? true : undefined}
          aria-labelledby="intake-label-openRoles"
        />
      </IntakeField>
      <IntakeField label="Hiring plans for the next 12 months" fieldKey="hiringPlans" error={fields.hiringPlans}>
        <Textarea
          value={values.hiringPlans}
          onChange={(event) => setValue("hiringPlans", event.target.value)}
          aria-invalid={fields.hiringPlans ? true : undefined}
          aria-labelledby="intake-label-hiringPlans"
        />
      </IntakeField>

      <fieldset className="space-y-3" data-intake-field="handbook">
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
        {fields.handbook ? (
          <p className="text-xs text-destructive" role="alert">
            {fields.handbook}
          </p>
        ) : null}
        {values.handbook === "yes" ? (
          <IntakeSkippableTextFollowUp
            label="When was it last updated?"
            fieldKey="handbookUpdated"
            error={fields.handbookUpdated}
            value={values.handbookUpdated}
            onChange={(next) => setValue("handbookUpdated", next)}
            onSkip={() => setValue("handbookUpdated", INTAKE_SKIPPED_ANSWER)}
          />
        ) : null}
      </fieldset>

      <fieldset className="space-y-3" data-intake-field="jobDescriptions">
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
        {fields.jobDescriptions ? (
          <p className="text-xs text-destructive" role="alert">
            {fields.jobDescriptions}
          </p>
        ) : null}
        {values.jobDescriptions === "yes" ? (
          <IntakeSkippableTextFollowUp
            label="Are they current?"
            fieldKey="jobDescriptionsCurrent"
            error={fields.jobDescriptionsCurrent}
            value={values.jobDescriptionsCurrent}
            onChange={(next) => setValue("jobDescriptionsCurrent", next)}
            onSkip={() => setValue("jobDescriptionsCurrent", INTAKE_SKIPPED_ANSWER)}
            placeholder="Current, out of date, or mixed"
          />
        ) : null}
      </fieldset>

      <IntakeField label="How often do managers hold 1:1s?" fieldKey="oneOnOneCadence" error={fields.oneOnOneCadence}>
        <Input
          value={values.oneOnOneCadence}
          onChange={(event) => setValue("oneOnOneCadence", event.target.value)}
          className="h-11"
          aria-invalid={fields.oneOnOneCadence ? true : undefined}
          aria-labelledby="intake-label-oneOnOneCadence"
        />
      </IntakeField>
      <IntakeField label="How often do performance reviews happen?" fieldKey="reviewCadence" error={fields.reviewCadence}>
        <Input
          value={values.reviewCadence}
          onChange={(event) => setValue("reviewCadence", event.target.value)}
          className="h-11"
          aria-invalid={fields.reviewCadence ? true : undefined}
          aria-labelledby="intake-label-reviewCadence"
        />
      </IntakeField>
      <IntakeField label="Who inside the company will own the work?" fieldKey="owners" error={fields.owners}>
        <Textarea
          value={values.owners}
          onChange={(event) => setValue("owners", event.target.value)}
          aria-invalid={fields.owners ? true : undefined}
          aria-labelledby="intake-label-owners"
        />
      </IntakeField>
      <IntakeField label="How many hours can those owners give?" fieldKey="ownerHours" error={fields.ownerHours}>
        <Input
          value={values.ownerHours}
          onChange={(event) => setValue("ownerHours", event.target.value)}
          className="h-11"
          aria-invalid={fields.ownerHours ? true : undefined}
          aria-labelledby="intake-label-ownerHours"
        />
      </IntakeField>
      <IntakeField label="Budget range for follow-on help (optional)" fieldKey="budgetRange" error={fields.budgetRange}>
        <select
          className="h-11 w-full rounded-lg border border-input bg-white px-3 text-sm font-normal"
          value={values.budgetRange}
          onChange={(event) => setValue("budgetRange", event.target.value)}
          aria-invalid={fields.budgetRange ? true : undefined}
          aria-labelledby="intake-label-budgetRange"
        >
          <option value="">Leave blank</option>
          {BUDGET_OPTIONS.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </IntakeField>
      <IntakeField label="Anything else we should know? (optional)" fieldKey="anythingElse" error={fields.anythingElse}>
        <Textarea
          value={values.anythingElse}
          onChange={(event) => setValue("anythingElse", event.target.value)}
          aria-invalid={fields.anythingElse ? true : undefined}
          aria-labelledby="intake-label-anythingElse"
        />
      </IntakeField>
    </div>
  );
}