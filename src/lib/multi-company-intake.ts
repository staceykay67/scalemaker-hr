import type { YesNo, YesNoUnsure, IntakeAnswers, IntakeField } from "@/lib/consult-intake";
import { emptyIntake, validateIntake } from "@/lib/consult-intake";
import type { AssessmentCompany } from "@/lib/multi-company-data";
import type { TurnoverValidationCompanies } from "@/lib/turnover-intake";

export type HrPersonHours = {
  name: string;
  hoursPerWeek: string;
  /** Company indexes this person supports (empty means all listed companies). */
  companyIndexes: number[];
};

export type PerCompanyIntakeBlock = {
  sameAsCompanyIndex: number | null;
  legalName: string;
  website: string;
  noWebsite: boolean;
  industry: string;
  statesLocations: string;
  headcountFullTime: string;
  headcountPartTime: string;
  headcountSeasonal: string;
  headcountContractors: string;
  tools: string;
  turnoverLeavers: string;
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
};

export type MultiCompanyIntakePack = {
  version: 1;
  leadershipTeam: string;
  sharedTools: string;
  callAvailability: string;
  whoOwnsHrToday: string;
  ninetyDayWin: string;
  budgetRange: string;
  anythingElse: string;
  sharedEmployeesBetweenCompanies: string;
  hrPeople: HrPersonHours[];
  perCompany: Record<string, PerCompanyIntakeBlock>;
};

export function emptyPerCompanyBlock(): PerCompanyIntakeBlock {
  return {
    sameAsCompanyIndex: null,
    legalName: "",
    website: "",
    noWebsite: false,
    industry: "",
    statesLocations: "",
    headcountFullTime: "",
    headcountPartTime: "",
    headcountSeasonal: "",
    headcountContractors: "",
    tools: "",
    turnoverLeavers: "",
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
  };
}

export function emptyMultiCompanyIntakePack(
  companies: AssessmentCompany[]
): MultiCompanyIntakePack {
  const perCompany: Record<string, PerCompanyIntakeBlock> = {};
  for (const company of companies) {
    const key = String(company.companyIndex);
    perCompany[key] = {
      ...emptyPerCompanyBlock(),
      legalName: company.name,
      industry: company.industry ?? "",
      statesLocations: [company.states, company.locations ? `${company.locations} locations` : ""]
        .filter(Boolean)
        .join("; "),
      headcountFullTime: company.fullTime ?? "",
      headcountPartTime: company.partTime ?? "",
    };
  }
  return {
    version: 1,
    leadershipTeam: "",
    sharedTools: "",
    callAvailability: "",
    whoOwnsHrToday: "",
    ninetyDayWin: "",
    budgetRange: "",
    anythingElse: "",
    sharedEmployeesBetweenCompanies: "",
    hrPeople: [{ name: "", hoursPerWeek: "", companyIndexes: companies.map((c) => c.companyIndex) }],
    perCompany,
  };
}

export function resolvePerCompanyBlocks(
  pack: MultiCompanyIntakePack,
  companies: AssessmentCompany[]
): Record<string, PerCompanyIntakeBlock> {
  const resolved: Record<string, PerCompanyIntakeBlock> = {};
  const byIndex = new Map(companies.map((c) => [c.companyIndex, c]));
  for (const company of companies) {
    const key = String(company.companyIndex);
    const block = pack.perCompany[key] ?? emptyPerCompanyBlock();
    if (
      block.sameAsCompanyIndex !== null &&
      block.sameAsCompanyIndex !== company.companyIndex &&
      byIndex.has(block.sameAsCompanyIndex)
    ) {
      const refKey = String(block.sameAsCompanyIndex);
      const ref = resolved[refKey] ?? pack.perCompany[refKey] ?? emptyPerCompanyBlock();
      resolved[key] = {
        ...ref,
        sameAsCompanyIndex: block.sameAsCompanyIndex,
        legalName: company.name,
      };
    } else {
      resolved[key] = { ...block, legalName: company.name || block.legalName };
    }
  }
  return resolved;
}

export function flattenMultiCompanyIntakeToLegacy(
  pack: MultiCompanyIntakePack,
  companies: AssessmentCompany[],
  mainCompanyIndex: number
): IntakeAnswers {
  const resolved = resolvePerCompanyBlocks(pack, companies);
  const mainKey = String(mainCompanyIndex);
  const main = resolved[mainKey] ?? emptyPerCompanyBlock();
  const turnoverLeaversByCompany: Record<string, string> = {};
  for (const company of companies) {
    const key = String(company.companyIndex);
    turnoverLeaversByCompany[key] = resolved[key]?.turnoverLeavers ?? "";
  }
  const hrHours =
    pack.hrPeople[0]?.hoursPerWeek?.trim() ||
    pack.hrPeople.map((p) => p.hoursPerWeek).find((h) => h.trim()) ||
    "";
  const hrWho = pack.whoOwnsHrToday.trim() || pack.leadershipTeam.trim();
  const owners =
    pack.leadershipTeam.trim() ||
    pack.hrPeople
      .map((p) => p.name)
      .filter(Boolean)
      .join(", ");
  const ownerHours = pack.hrPeople
    .map((p) => (p.name && p.hoursPerWeek ? `${p.name}: ${p.hoursPerWeek} hrs/wk` : p.hoursPerWeek))
    .filter(Boolean)
    .join("; ");
  return {
    ...emptyIntake(),
    legalName: main.legalName,
    website: main.website,
    noWebsite: main.noWebsite,
    industry: main.industry,
    statesLocations: main.statesLocations,
    headcountFullTime: main.headcountFullTime,
    headcountPartTime: main.headcountPartTime,
    headcountSeasonal: main.headcountSeasonal,
    headcountContractors: main.headcountContractors,
    hrWho,
    hrHoursPerWeek: hrHours,
    tools: pack.sharedTools.trim() || main.tools,
    turnoverLeaversByCompany,
    turnoverLeavers: main.turnoverLeavers,
    turnoverRoles: main.turnoverRoles,
    openRoles: main.openRoles,
    hiringPlans: main.hiringPlans,
    handbook: main.handbook,
    handbookUpdated: main.handbookUpdated,
    jobDescriptions: main.jobDescriptions,
    jobDescriptionsCurrent: main.jobDescriptionsCurrent,
    oneOnOneCadence: main.oneOnOneCadence,
    reviewCadence: main.reviewCadence,
    employeeRelationsMatter: main.employeeRelationsMatter,
    ninetyDayWin: pack.ninetyDayWin,
    owners,
    ownerHours,
    budgetRange: pack.budgetRange,
    anythingElse: pack.anythingElse,
    multiCompanyPack: pack,
  };
}

export type MultiCompanyIntakeValidation = {
  ok: true;
  legacy: IntakeAnswers;
  pack: MultiCompanyIntakePack;
} | {
  ok: false;
  error: string;
  fields: Record<string, string>;
};

function readPack(source: unknown): MultiCompanyIntakePack | null {
  if (!source || typeof source !== "object" || Array.isArray(source)) return null;
  const block = source as Record<string, unknown>;
  if (block.version !== 1) return null;
  if (!block.perCompany || typeof block.perCompany !== "object") return null;
  return block as unknown as MultiCompanyIntakePack;
}

export function validateMultiCompanyIntake(
  packInput: unknown,
  companies: AssessmentCompany[],
  mainCompanyIndex: number,
  options?: { toolsOptional?: boolean }
): MultiCompanyIntakeValidation {
  const pack = readPack(packInput);
  if (!pack || companies.length < 2) {
    return { ok: false, error: "Multi-company answers are missing.", fields: {} };
  }
  const fields: Record<string, string> = {};
  if (!pack.leadershipTeam.trim()) fields.leadershipTeam = "Describe your leadership team.";
  if (!pack.whoOwnsHrToday.trim()) fields.whoOwnsHrToday = "Tell us who owns HR today.";
  if (!pack.ninetyDayWin.trim()) fields.ninetyDayWin = "Describe what a 90-day win looks like.";
  if (!pack.callAvailability.trim()) fields.callAvailability = "Share your availability for the call.";

  let hrValid = false;
  pack.hrPeople.forEach((person, index) => {
    if (!person.hoursPerWeek.trim()) {
      fields[`hrPeople.${index}.hoursPerWeek`] = "Enter weekly hours for this person.";
    }
    if (person.hoursPerWeek.trim() && !/^\d{1,3}(\.\d{1,2})?$/.test(person.hoursPerWeek.trim())) {
      fields[`hrPeople.${index}.hoursPerWeek`] = "Enter hours as a number.";
    }
    if (person.hoursPerWeek.trim()) hrValid = true;
  });
  if (!hrValid) fields.hrPeople = "Add at least one person with weekly HR hours.";

  const resolved = resolvePerCompanyBlocks(pack, companies);
  const turnoverCompanies: TurnoverValidationCompanies = companies.map((c) => ({
    companyIndex: c.companyIndex,
    name: c.name,
    fullTime: resolved[String(c.companyIndex)]?.headcountFullTime ?? c.fullTime,
    partTime: resolved[String(c.companyIndex)]?.headcountPartTime ?? c.partTime,
  }));

  const legacyBase = flattenMultiCompanyIntakeToLegacy(pack, companies, mainCompanyIndex);
  const legacyValidated = validateIntake(legacyBase, {
    toolsOptional: options?.toolsOptional,
    turnoverCompanies,
    turnoverHeadcountContext: { resultsCompanies: companies },
  });

  if (!legacyValidated.ok) {
    for (const [key, message] of Object.entries(legacyValidated.fields)) {
      fields[key] = message;
    }
  }

  if (Object.keys(fields).length) {
    return {
      ok: false,
      error: "Check the highlighted questions and try again.",
      fields,
    };
  }
  if (!legacyValidated.ok) {
    return { ok: false, error: legacyValidated.error, fields };
  }
  return {
    ok: true,
    legacy: { ...legacyValidated.value, multiCompanyPack: pack },
    pack,
  };
}

export function multiCompanyIntakeSummary(
  pack: MultiCompanyIntakePack,
  companies: AssessmentCompany[]
): string {
  const resolved = resolvePerCompanyBlocks(pack, companies);
  const lines: string[] = [
    "Shared (all companies):",
    `Leadership team: ${pack.leadershipTeam}`,
    `Who owns HR today: ${pack.whoOwnsHrToday}`,
    `Shared payroll/HR tools: ${pack.sharedTools || "(none listed)"}`,
    `Call availability: ${pack.callAvailability}`,
    `Employees working for more than one company: ${pack.sharedEmployeesBetweenCompanies || "(not provided)"}`,
    `90-day win: ${pack.ninetyDayWin}`,
    `Budget range: ${pack.budgetRange || "(not provided)"}`,
    `Anything else: ${pack.anythingElse || "(none)"}`,
    "",
    "Weekly HR hours (by person):",
  ];
  for (const person of pack.hrPeople) {
    const cos =
      person.companyIndexes.length === 0
        ? "all companies"
        : person.companyIndexes
            .map((idx) => companies.find((c) => c.companyIndex === idx)?.name ?? `Company ${idx}`)
            .join(", ");
    lines.push(
      `- ${person.name || "Unnamed"}: ${person.hoursPerWeek} hrs/wk (${cos})`
    );
  }
  for (const company of companies) {
    const key = String(company.companyIndex);
    const block = resolved[key]!;
    lines.push("", `Company: ${company.name}`);
    lines.push(`  Legal name: ${block.legalName}`);
    lines.push(`  Industry: ${block.industry}`);
    lines.push(`  States and locations: ${block.statesLocations}`);
    lines.push(
      `  Headcount: ${block.headcountFullTime} FT, ${block.headcountPartTime} PT, ${block.headcountSeasonal} seasonal, ${block.headcountContractors} contractors`
    );
    lines.push(`  Tools: ${block.tools || "(same as shared)"}`);
    lines.push(`  Turnover (12 mo leavers): ${block.turnoverLeavers || "0"}`);
    lines.push(`  Hiring plans: ${block.hiringPlans}`);
    lines.push(`  Open roles: ${block.openRoles}`);
    lines.push(`  Employee-relations matter now: ${block.employeeRelationsMatter}`);
  }
  return lines.join("\n");
}

export function isMultiCompanyIntakeField(field: string): field is IntakeField | string {
  return field.startsWith("hrPeople.") || field === "leadershipTeam" || field === "whoOwnsHrToday";
}