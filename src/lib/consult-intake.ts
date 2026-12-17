import { normalizeCompanyWebsite } from "@/lib/company-website";
import type { MultiCompanyIntakePack } from "@/lib/multi-company-intake";
import { planDocWebsiteDisplayLine, readNoWebsiteFromInput } from "@/lib/consult-website-intake";
import {
  intakeTurnoverCompaniesFromStored,
  turnoverSummaryLine,
  validateTurnoverFields,
  type TurnoverValidationCompanies,
} from "@/lib/turnover-intake";

export const BUDGET_OPTIONS = [
  "Under $2,500",
  "$2,500 to $7,500",
  "$7,500 to $15,000",
  "Over $15,000",
  "Not sure yet",
  "Prefer not to say",
] as const;

export const YES_NO_UNSURE = ["yes", "no", "unsure"] as const;
export const YES_NO = ["yes", "no"] as const;

/** Stored when a client skips a conditional follow-up (e.g. handbook last updated). */
export const INTAKE_SKIPPED_ANSWER = "Skipped";

export function isSkippedIntakeAnswer(value: string): boolean {
  return text(value).toLowerCase() === INTAKE_SKIPPED_ANSWER.toLowerCase();
}

function handbookFollowUpLabel(answers: IntakeAnswers): string {
  if (answers.handbook !== "yes") {
    return answers.handbook === "no" ? "No" : "Not sure";
  }
  if (isSkippedIntakeAnswer(answers.handbookUpdated)) return "Yes (last updated: Skipped)";
  return `Yes, last updated ${answers.handbookUpdated}`;
}

function jobDescriptionsFollowUpLabel(answers: IntakeAnswers): string {
  if (answers.jobDescriptions !== "yes") {
    return answers.jobDescriptions === "no" ? "No" : "Not sure";
  }
  if (isSkippedIntakeAnswer(answers.jobDescriptionsCurrent)) return "Yes (current: Skipped)";
  return `Yes. Current: ${answers.jobDescriptionsCurrent}`;
}

export type YesNoUnsure = (typeof YES_NO_UNSURE)[number];
export type YesNo = (typeof YES_NO)[number];

export type IntakeAnswers = {
  legalName: string;
  website: string;
  noWebsite: boolean;
  industry: string;
  statesLocations: string;
  sizeFromAssessment: string;
  headcountFullTime: string;
  headcountPartTime: string;
  headcountSeasonal: string;
  headcountContractors: string;
  hrWho: string;
  hrHoursPerWeek: string;
  tools: string;
  /** Legacy free-text turnover; new intakes use turnoverLeavers. */
  turnover: string;
  turnoverLeavers: string;
  turnoverPercent: string;
  turnoverLeaversByCompany: Record<string, string>;
  turnoverPercentByCompany: Record<string, string>;
  turnoverPercentCombined: string;
  turnoverCompanyNames: Record<string, string>;
  turnoverRoles: string;
  openRoles: string;
  hiringPlans: string;
  handbook: YesNoUnsure;
  handbookUpdated: string;
  jobDescriptions: YesNoUnsure;
  jobDescriptionsCurrent: string;
  oneOnOneCadence: string;
  reviewCadence: string;
  employeeRelationsMatter: YesNo;
  ninetyDayWin: string;
  owners: string;
  ownerHours: string;
  budgetRange: string;
  anythingElse: string;
  /** Present only on multi-company consult intakes (PR 4). */
  multiCompanyPack?: MultiCompanyIntakePack | null;
};

export type IntakeField = keyof IntakeAnswers;

export type IntakeValidation =
  | { ok: true; value: IntakeAnswers }
  | { ok: false; error: string; fields: Partial<Record<IntakeField, string>> };

const SENSITIVE_KEYS = new Set([
  "ssn",
  "socialsecurity",
  "socialsecuritynumber",
  "employeename",
  "employeenames",
  "dateofbirth",
  "dob",
  "medical",
  "diagnosis",
  "employeerelationsdetails",
  "claimdetails",
]);

const COUNT_FIELDS = [
  "headcountFullTime",
  "headcountPartTime",
  "headcountSeasonal",
  "headcountContractors",
] as const;

export function emptyIntake(): IntakeAnswers {
  return {
    legalName: "",
    website: "",
    noWebsite: false,
    industry: "",
    statesLocations: "",
    sizeFromAssessment: "",
    headcountFullTime: "",
    headcountPartTime: "",
    headcountSeasonal: "",
    headcountContractors: "",
    hrWho: "",
    hrHoursPerWeek: "",
    tools: "",
    turnover: "",
    turnoverLeavers: "",
    turnoverPercent: "",
    turnoverLeaversByCompany: {},
    turnoverPercentByCompany: {},
    turnoverPercentCombined: "",
    turnoverCompanyNames: {},
    turnoverRoles: "",
    openRoles: "",
    hiringPlans: "",
    handbook: "unsure",
    handbookUpdated: "",
    jobDescriptions: "unsure",
    jobDescriptionsCurrent: "",
    oneOnOneCadence: "",
    reviewCadence: "",
    employeeRelationsMatter: "no",
    ninetyDayWin: "",
    owners: "",
    ownerHours: "",
    budgetRange: "",
    anythingElse: "",
  };
}

export function prefillIntakeFromProfile(
  profile: Record<string, string> | undefined,
  contact?: { firstName?: string; lastName?: string }
): Partial<IntakeAnswers> {
  const states = profile?.states?.trim() ?? "";
  const locations = profile?.locations?.trim() ?? "";
  const locationPhrase = locations
    ? locations === "One"
      ? "One location"
      : `${locations} locations`
    : "";
  const statesLocations = [states, locationPhrase].filter(Boolean).join("; ");
  const legalName = `${contact?.firstName ?? ""} ${contact?.lastName ?? ""}`.trim();
  return {
    legalName,
    statesLocations,
    sizeFromAssessment: profile?.employees?.trim() ?? "",
    hrWho: profile?.hrOwner?.trim() ?? "",
  };
}

function sensitiveKeys(value: unknown, found: string[] = []): string[] {
  if (!value || typeof value !== "object") return found;
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    const normalized = key.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (SENSITIVE_KEYS.has(normalized)) found.push(key);
    sensitiveKeys(child, found);
  }
  return found;
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function requireText(
  fields: Partial<Record<IntakeField, string>>,
  source: Record<string, unknown>,
  key: IntakeField,
  label: string,
  max: number
) {
  const value = text(source[key]);
  if (!value) fields[key] = `Enter ${label}.`;
  else if (value.length > max) fields[key] = `Keep ${label} under ${max} characters.`;
  return value;
}

export function validatePreBookIntake(input: unknown): IntakeValidation {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, error: "Answers are missing.", fields: {} };
  }
  const sensitive = sensitiveKeys(input);
  if (sensitive.length > 0) {
    return {
      ok: false,
      error:
        "Remove sensitive personal data. Do not send Social Security numbers, employee names, or claim details.",
      fields: {},
    };
  }
  const source = input as Record<string, unknown>;
  const fields: Partial<Record<IntakeField, string>> = {};
  const value = emptyIntake();

  value.legalName = requireText(fields, source, "legalName", "the legal name", 200);
  applyWebsiteValidation(fields, source, value);
  value.industry = requireText(fields, source, "industry", "the industry", 200);
  value.statesLocations = requireText(
    fields,
    source,
    "statesLocations",
    "the states and locations",
    500
  );
  value.sizeFromAssessment = text(source.sizeFromAssessment).slice(0, 80);

  for (const key of COUNT_FIELDS) {
    const count = text(source[key]);
    if (!/^\d{1,6}$/.test(count)) {
      fields[key] = "Enter a whole number, or 0.";
    } else {
      value[key] = count;
    }
  }

  value.hrWho = requireText(fields, source, "hrWho", "who handles HR", 300);
  value.hrHoursPerWeek = requireText(fields, source, "hrHoursPerWeek", "HR hours per week", 80);

  const matter = text(source.employeeRelationsMatter);
  if (!YES_NO.includes(matter as YesNo)) {
    fields.employeeRelationsMatter = "Answer yes or no only. Do not include details.";
  } else {
    value.employeeRelationsMatter = matter as YesNo;
  }

  value.ninetyDayWin = requireText(fields, source, "ninetyDayWin", "what a 90-day win looks like", 2000);

  if (Object.keys(fields).length > 0) {
    return {
      ok: false,
      error: "Check the highlighted answers and try again.",
      fields,
    };
  }
  return { ok: true, value };
}

function applyWebsiteValidation(
  fields: Partial<Record<IntakeField, string>>,
  source: Record<string, unknown>,
  value: IntakeAnswers
) {
  value.noWebsite = readNoWebsiteFromInput(source);
  if (value.noWebsite) {
    value.website = "";
    return;
  }
  const website = normalizeCompanyWebsite(text(source.website));
  if (!website.ok) {
    if (text(source.website).trim()) fields.website = website.error;
    return;
  }
  value.website = website.url;
}

export type IntakeValidationOptions = {
  toolsOptional?: boolean;
  turnoverCompanies?: TurnoverValidationCompanies | null;
  turnoverHeadcountContext?: {
    profile?: Record<string, string> | null;
    resultsCompanies?: Pick<
      import("@/lib/multi-company-data").AssessmentCompany,
      "fullTime" | "partTime"
    >[] | null;
  } | null;
};

export function validateIntake(
  input: unknown,
  options?: IntakeValidationOptions
): IntakeValidation {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, error: "Business Profile answers are missing.", fields: {} };
  }
  const sensitive = sensitiveKeys(input);
  if (sensitive.length > 0) {
    return {
      ok: false,
      error:
        "Remove sensitive personal data. Do not send Social Security numbers, employee names, or claim details.",
      fields: {},
    };
  }

  const source = input as Record<string, unknown>;
  const fields: Partial<Record<IntakeField, string>> = {};
  const value = emptyIntake();

  value.legalName = requireText(fields, source, "legalName", "the legal name", 200);
  applyWebsiteValidation(fields, source, value);
  value.industry = requireText(fields, source, "industry", "the industry", 200);
  value.statesLocations = requireText(
    fields,
    source,
    "statesLocations",
    "the states and locations",
    500
  );
  value.sizeFromAssessment = text(source.sizeFromAssessment).slice(0, 80);

  for (const key of COUNT_FIELDS) {
    const count = text(source[key]);
    if (!/^\d{1,6}$/.test(count)) {
      fields[key] = "Enter a whole number, or 0.";
    } else {
      value[key] = count;
    }
  }

  value.hrWho = requireText(fields, source, "hrWho", "who handles HR", 300);
  value.hrHoursPerWeek = requireText(fields, source, "hrHoursPerWeek", "HR hours per week", 80);
  if (options?.toolsOptional) value.tools = text(source.tools).slice(0, 500);
  else value.tools = requireText(fields, source, "tools", "the payroll, HRis, and time tools", 500);
  const turnover = validateTurnoverFields(source, value, {
    multiCompanyCompanies: options?.turnoverCompanies ?? null,
    headcountContext: options?.turnoverHeadcountContext ?? null,
  });
  if (turnover.fieldErrors.turnover) fields.turnover = turnover.fieldErrors.turnover;
  if (turnover.fieldErrors.turnoverLeavers) fields.turnoverLeavers = turnover.fieldErrors.turnoverLeavers;
  if (Object.keys(turnover.companyErrors).length) {
    fields.turnoverLeavers = turnover.fieldErrors.turnoverLeavers ?? "Check the leaver counts for each company.";
  } else {
    value.turnover = turnover.turnover;
    value.turnoverLeavers = turnover.turnoverLeavers;
    value.turnoverPercent = turnover.turnoverPercent;
    value.turnoverLeaversByCompany = turnover.turnoverLeaversByCompany;
    value.turnoverPercentByCompany = turnover.turnoverPercentByCompany;
    value.turnoverPercentCombined = turnover.turnoverPercentCombined;
    if (options?.turnoverCompanies?.length) {
      const names: Record<string, string> = {};
      for (const company of options.turnoverCompanies) {
        names[String(company.companyIndex)] = company.name.trim();
      }
      value.turnoverCompanyNames = names;
    }
  }

  value.turnoverRoles = requireText(
    fields,
    source,
    "turnoverRoles",
    "the roles that turn over most",
    500
  );
  value.openRoles = requireText(fields, source, "openRoles", "open or hard-to-fill roles", 500);
  value.hiringPlans = requireText(fields, source, "hiringPlans", "12-month hiring plans", 500);

  const handbook = text(source.handbook);
  if (!YES_NO_UNSURE.includes(handbook as YesNoUnsure)) {
    fields.handbook = "Choose yes, no, or not sure.";
  } else {
    value.handbook = handbook as YesNoUnsure;
  }
  value.handbookUpdated = text(source.handbookUpdated).slice(0, 200);
  if (isSkippedIntakeAnswer(value.handbookUpdated)) {
    value.handbookUpdated = INTAKE_SKIPPED_ANSWER;
  }
  if (value.handbook === "yes" && !value.handbookUpdated) {
    fields.handbookUpdated = "Enter when the handbook was last updated, or tap Skip.";
  }

  const jobDescriptions = text(source.jobDescriptions);
  if (!YES_NO_UNSURE.includes(jobDescriptions as YesNoUnsure)) {
    fields.jobDescriptions = "Choose yes, no, or not sure.";
  } else {
    value.jobDescriptions = jobDescriptions as YesNoUnsure;
  }
  value.jobDescriptionsCurrent = text(source.jobDescriptionsCurrent).slice(0, 200);
  if (isSkippedIntakeAnswer(value.jobDescriptionsCurrent)) {
    value.jobDescriptionsCurrent = INTAKE_SKIPPED_ANSWER;
  }
  if (value.jobDescriptions === "yes" && !value.jobDescriptionsCurrent) {
    fields.jobDescriptionsCurrent = "Say whether the job descriptions are current, or tap Skip.";
  }

  value.oneOnOneCadence = requireText(fields, source, "oneOnOneCadence", "the 1:1 cadence", 200);
  value.reviewCadence = requireText(fields, source, "reviewCadence", "the review cadence", 200);

  const matter = text(source.employeeRelationsMatter);
  if (!YES_NO.includes(matter as YesNo)) {
    fields.employeeRelationsMatter = "Answer yes or no only. Do not include details.";
  } else {
    value.employeeRelationsMatter = matter as YesNo;
  }

  value.ninetyDayWin = requireText(fields, source, "ninetyDayWin", "what a 90-day win looks like", 2000);
  value.owners = requireText(fields, source, "owners", "the internal owners", 500);
  value.ownerHours = requireText(fields, source, "ownerHours", "the hours they can give", 200);

  value.budgetRange = text(source.budgetRange);
  if (value.budgetRange && !BUDGET_OPTIONS.includes(value.budgetRange as (typeof BUDGET_OPTIONS)[number])) {
    fields.budgetRange = "Choose a budget range, or leave it blank.";
  }
  value.anythingElse = text(source.anythingElse);
  if (value.anythingElse.length > 2000) {
    fields.anythingElse = "Keep the extra note under 2000 characters.";
  }

  if (Object.keys(fields).length > 0) {
    return {
      ok: false,
      error: "Check the highlighted questions and try again.",
      fields,
    };
  }
  return { ok: true, value };
}

export function sampleIntake(overrides: Partial<IntakeAnswers> = {}): IntakeAnswers {
  return {
    ...emptyIntake(),
    legalName: "Jordan Lee",
    website: "example.com",
    industry: "Specialty trades",
    statesLocations: "Arizona; Two locations",
    sizeFromAssessment: "10 to 24",
    headcountFullTime: "18",
    headcountPartTime: "4",
    headcountSeasonal: "0",
    headcountContractors: "2",
    hrWho: "Owner or founder",
    hrHoursPerWeek: "5",
    tools: "QuickBooks payroll, spreadsheets, and a shared inbox",
    turnover: "",
    turnoverLeavers: "4",
    turnoverPercent: "18.2",
    turnoverRoles: "Field leads and drivers",
    openRoles: "Two field leads have been open for months",
    hiringPlans: "Add one office coordinator this year",
    handbook: "yes",
    handbookUpdated: "2022",
    jobDescriptions: "no",
    jobDescriptionsCurrent: "",
    oneOnOneCadence: "Informal, when something is wrong",
    reviewCadence: "No formal reviews",
    employeeRelationsMatter: "no",
    ninetyDayWin: "A written 90-day plan the owner can run without adding an HR hire.",
    owners: "Jordan Lee, owner",
    ownerHours: "3 hours a week",
    budgetRange: "Not sure yet",
    anythingElse: "",
    ...overrides,
  };
}

export function intakeSummary(answers: IntakeAnswers): string {
  const handbook = handbookFollowUpLabel(answers);
  const descriptions = jobDescriptionsFollowUpLabel(answers);
  return [
    `Legal name: ${answers.legalName}`,
    planDocWebsiteDisplayLine(answers),
    `Industry: ${answers.industry}`,
    `States and locations: ${answers.statesLocations}`,
    `Size from assessment: ${answers.sizeFromAssessment || "(not provided)"}`,
    `Headcount: ${answers.headcountFullTime} full-time, ${answers.headcountPartTime} part-time, ${answers.headcountSeasonal} seasonal, ${answers.headcountContractors} contractors`,
    `Who does HR: ${answers.hrWho}`,
    `HR hours per week: ${answers.hrHoursPerWeek}`,
    answers.tools.trim()
      ? `Payroll, HRis, and time tools: ${answers.tools}`
      : "Payroll, HRis, and time tools: answered on the HR tools map.",
    `12-month turnover: ${turnoverSummaryLine(answers)}`,
    `Roles that turn over most: ${answers.turnoverRoles}`,
    `Open or hard-to-fill roles: ${answers.openRoles}`,
    `12-month hiring plans: ${answers.hiringPlans}`,
    `Handbook: ${handbook}`,
    `Job descriptions: ${descriptions}`,
    `1:1 cadence: ${answers.oneOnOneCadence}`,
    `Review cadence: ${answers.reviewCadence}`,
    `Current employee-relations issue, claim, or agency matter: ${answers.employeeRelationsMatter === "yes" ? "Yes" : "No"}`,
    `90-day win: ${answers.ninetyDayWin}`,
    `Internal owners: ${answers.owners}`,
    `Hours they can give: ${answers.ownerHours}`,
    `Budget range for follow-on help: ${answers.budgetRange || "(not provided)"}`,
    `Anything else: ${answers.anythingElse || "(none)"}`,
  ].join("\n");
}

export function isAssessmentId(value: string): boolean {
  return /^[A-Za-z0-9_-]{8,80}$/.test(value);
}

export { intakeTurnoverCompaniesFromStored };
