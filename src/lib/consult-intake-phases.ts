import {
  emptyIntake,
  validateIntake,
  validatePreBookIntake,
  type IntakeAnswers,
  type IntakeField,
  type IntakeValidation,
} from "@/lib/consult-intake";

export { validatePreBookIntake };

/** Fields collected on the booking page before the calendar event is created. */
export const PREBOOK_INTAKE_FIELDS = [
  "legalName",
  "website",
  "industry",
  "statesLocations",
  "sizeFromAssessment",
  "headcountFullTime",
  "headcountPartTime",
  "headcountSeasonal",
  "headcountContractors",
  "hrWho",
  "hrHoursPerWeek",
  "employeeRelationsMatter",
  "ninetyDayWin",
] as const satisfies readonly IntakeField[];

export type PrebookIntakeField = (typeof PREBOOK_INTAKE_FIELDS)[number];

/** Remaining-intake fields in display order (for scroll-to-error). */
export const REMAINING_INTAKE_FIELD_ORDER = [
  "tools",
  "turnover",
  "turnoverRoles",
  "openRoles",
  "hiringPlans",
  "handbook",
  "handbookUpdated",
  "jobDescriptions",
  "jobDescriptionsCurrent",
  "oneOnOneCadence",
  "reviewCadence",
  "owners",
  "ownerHours",
  "budgetRange",
  "anythingElse",
] as const satisfies readonly IntakeField[];

/** Optional on the booking page; everything else in PREBOOK_INTAKE_FIELDS is required server-side. */
export const PREBOOK_OPTIONAL_INTAKE_FIELDS = ["website", "sizeFromAssessment"] as const satisfies readonly PrebookIntakeField[];

const PREBOOK_SET = new Set<IntakeField>(PREBOOK_INTAKE_FIELDS);
const PREBOOK_OPTIONAL_SET = new Set<IntakeField>(PREBOOK_OPTIONAL_INTAKE_FIELDS);

export function isPrebookRequiredField(field: IntakeField): boolean {
  return PREBOOK_SET.has(field) && !PREBOOK_OPTIONAL_SET.has(field);
}

export function mergeIntake(
  base: IntakeAnswers | null | undefined,
  patch: Partial<IntakeAnswers>
): IntakeAnswers {
  return { ...emptyIntake(), ...base, ...patch };
}

export function isRemainingIntakeComplete(
  answers: IntakeAnswers,
  options?: { toolsOptional?: boolean }
): boolean {
  const validated = validateIntake(answers, options);
  return validated.ok;
}

export function remainingIntakeFieldErrors(
  answers: IntakeAnswers,
  options?: { toolsOptional?: boolean }
): Partial<Record<IntakeField, string>> {
  const validated = validateIntake(answers, options);
  if (validated.ok) return {};
  const fields: Partial<Record<IntakeField, string>> = {};
  for (const [key, message] of Object.entries(validated.fields)) {
    const field = key as IntakeField;
    if (!PREBOOK_SET.has(field)) fields[field] = message;
  }
  return fields;
}

export function validateRemainingIntake(
  input: unknown,
  base: IntakeAnswers,
  options?: { toolsOptional?: boolean }
): IntakeValidation {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, error: "Answers are missing.", fields: {} };
  }
  const patch = input as Record<string, unknown>;
  const merged = mergeIntake(base, patch as Partial<IntakeAnswers>);
  const fields = remainingIntakeFieldErrors(merged, options);
  if (Object.keys(fields).length > 0) {
    return {
      ok: false,
      error: "Check the highlighted questions and try again.",
      fields,
    };
  }
  const validated = validateIntake(merged, options);
  if (!validated.ok) {
    return validated;
  }
  return { ok: true, value: validated.value };
}

export function preBookIntakeReady(values: Partial<IntakeAnswers>): boolean {
  return validatePreBookIntake(values).ok;
}