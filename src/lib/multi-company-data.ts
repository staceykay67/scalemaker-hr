import { PROFILE_QUESTIONS } from "@/lib/assessment-data";

export const MULTI_COMPANY_OPENING = {
  id: "runsMultipleCompanies",
  label: "Does your leadership team run more than one company?",
  help: "Count each business with its own name or tax ID (EIN) as a separate company, even if the same people run them.",
} as const;

export const MAX_COMPANIES_IN_ASSESSMENT = 4;

/** Same headcount bands as the single-company employees question. */
export const COMPANY_EMPLOYEE_BANDS = PROFILE_QUESTIONS.find((q) => q.id === "employees")!
  .options as readonly string[];

export const COMPANY_LOCATION_OPTIONS = PROFILE_QUESTIONS.find((q) => q.id === "locations")!
  .options as readonly string[];

/** Industry choices for the company list (aligned with common intake categories). */
export const INDUSTRY_OPTIONS = [
  "Healthcare",
  "Dental or medical practice",
  "Home health or senior care",
  "Restaurants or hospitality",
  "Retail",
  "Construction or trades",
  "Professional services",
  "Manufacturing or distribution",
  "Technology or software",
  "Nonprofit",
  "Other",
] as const;

export type TriStateAnswer = "yes" | "no" | "some";

export type AssessmentCompany = {
  companyIndex: number;
  name: string;
  industry: string;
  fullTime: string;
  partTime: string;
  states: string;
  locations: string;
};

export type MultiCompanySharing = {
  sharedDecisions: TriStateAnswer | "";
  sharedDecisionsCompanyIndexes: number[];
  sharedHr: TriStateAnswer | "";
  sharedHrCompanyIndexes: number[];
  handbookByCompany: Record<string, "yes" | "no" | "">;
  payrollByCompany: Record<string, "yes" | "no" | "">;
  ownershipByCompany: Record<string, string>;
};

export type MultiCompanyState = {
  /** When flag is off, leave empty and ignore the rest. */
  runsMultipleCompanies: "" | "yes" | "no";
  companies: AssessmentCompany[];
  sharing: MultiCompanySharing;
  /** Set when visitor tries to add a fifth company. */
  tooManyCompanies: boolean;
  groupId: string | null;
};

export const emptySharing = (): MultiCompanySharing => ({
  sharedDecisions: "",
  sharedDecisionsCompanyIndexes: [],
  sharedHr: "",
  sharedHrCompanyIndexes: [],
  handbookByCompany: {},
  payrollByCompany: {},
  ownershipByCompany: {},
});

export const emptyCompany = (companyIndex: number): AssessmentCompany => ({
  companyIndex,
  name: "",
  industry: "",
  fullTime: "",
  partTime: "",
  states: "",
  locations: "",
});

export const emptyMultiCompanyState = (): MultiCompanyState => ({
  runsMultipleCompanies: "",
  companies: [emptyCompany(0)],
  sharing: emptySharing(),
  tooManyCompanies: false,
  groupId: null,
});

export const SHARING_QUESTIONS = {
  sharedDecisions: {
    id: "sharedDecisions",
    label:
      "Do the same people make hiring, pay and discipline decisions for all of these companies?",
  },
  sharedHr: {
    id: "sharedHr",
    label: "Do they share the same HR person or HR team?",
  },
  handbook: {
    id: "handbook",
    label: "Do they use the same employee handbook?",
    perCompany: true,
  },
  payroll: {
    id: "payroll",
    label: "Do they use the same payroll system?",
    perCompany: true,
  },
  ownership: {
    id: "ownership",
    label:
      "Who owns each company? List owners and rough percentages. Include family members (spouse, children, parents).",
    optional: true,
    help: "This helps us flag size rules that can count related companies together. We never share it.",
    perCompany: true,
  },
} as const;

export const GROUP_PROFILE_QUESTION_IDS = ["role", "growth", "hrOwner"] as const;

/** Headcount fields filled from the main company when multi-company path is used. */
export function parseHeadcountBand(band: string): { fullTime: number; partTime: number } {
  const text = band.trim();
  if (!text) return { fullTime: 0, partTime: 0 };
  const match = text.match(/(\d+)/);
  if (!match) return { fullTime: 0, partTime: 0 };
  const low = Number(match[1]);
  if (text.startsWith("1 to") || text === "1 to 9") return { fullTime: 5, partTime: 0 };
  if (text.includes("200 or more")) return { fullTime: 200, partTime: 0 };
  const range = text.match(/(\d+)\s+to\s+(\d+)/);
  if (range) {
    const a = Number(range[1]);
    const b = Number(range[2]);
    return { fullTime: Math.round((a + b) / 2), partTime: 0 };
  }
  return { fullTime: low, partTime: 0 };
}

export function employeeBandFromCounts(fullTime: number, partTime: number): string {
  const total = fullTime + partTime;
  if (total <= 9) return "1 to 9";
  if (total <= 24) return "10 to 24";
  if (total <= 49) return "25 to 49";
  if (total <= 99) return "50 to 99";
  if (total <= 149) return "100 to 149";
  if (total <= 199) return "150 to 199";
  return "200 or more";
}

export function totalEmployees(company: Pick<AssessmentCompany, "fullTime" | "partTime">): number {
  const ft = Number(company.fullTime) || 0;
  const pt = Number(company.partTime) || 0;
  return ft + pt;
}