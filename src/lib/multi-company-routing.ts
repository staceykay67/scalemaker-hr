import {
  type AssessmentCompany,
  type MultiCompanySharing,
  totalEmployees,
  type TriStateAnswer,
} from "@/lib/multi-company-data";

export type MultiCompanyRoutingInput = {
  companies: AssessmentCompany[];
  sharing: MultiCompanySharing;
  tooManyCompanies?: boolean;
};

export type MultiCompanyRoutingResult = {
  planCount: 1 | 2;
  mainCompanyIndex: number;
  /** Companies under 15 total employees that fold into the main plan (no separate track). */
  foldInCompanyIndexes: number[];
  someAnswersFlag: boolean;
  reason: string;
  /** When true, visitor should be routed to a scoping call with no scored assessment. */
  scopingCallOnly: boolean;
};

function normalizeStates(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[;,]+/g, ";")
    .replace(/\s+/g, " ");
}

function companySharesTriState(
  answer: TriStateAnswer | "",
  includedIndexes: number[],
  companyIndex: number
): boolean {
  if (answer === "yes") return true;
  if (answer === "no") return false;
  if (answer === "some") return includedIndexes.includes(companyIndex);
  return true;
}

function differenceCount(
  main: AssessmentCompany,
  other: AssessmentCompany,
  sharing: MultiCompanySharing
): number {
  let count = 0;
  if (main.industry.trim().toLowerCase() !== other.industry.trim().toLowerCase()) count += 1;
  if (normalizeStates(main.states) !== normalizeStates(other.states)) count += 1;

  const mainHandbook = sharing.handbookByCompany[String(main.companyIndex)] ?? "yes";
  const otherHandbook = sharing.handbookByCompany[String(other.companyIndex)] ?? "yes";
  if (mainHandbook && otherHandbook && mainHandbook !== otherHandbook) count += 1;

  const mainPayroll = sharing.payrollByCompany[String(main.companyIndex)] ?? "yes";
  const otherPayroll = sharing.payrollByCompany[String(other.companyIndex)] ?? "yes";
  if (mainPayroll && otherPayroll && mainPayroll !== otherPayroll) count += 1;

  const mainHrSystem = companySharesTriState(
    sharing.sharedHr,
    sharing.sharedHrCompanyIndexes,
    main.companyIndex
  );
  const otherHrSystem = companySharesTriState(
    sharing.sharedHr,
    sharing.sharedHrCompanyIndexes,
    other.companyIndex
  );
  if (mainHrSystem !== otherHrSystem) count += 1;

  return count;
}

export function pickMainCompanyIndex(companies: AssessmentCompany[]): number {
  if (companies.length === 0) return 0;
  let bestIndex = companies[0].companyIndex;
  let bestTotal = totalEmployees(companies[0]);
  for (const company of companies.slice(1)) {
    const total = totalEmployees(company);
    if (total > bestTotal) {
      bestTotal = total;
      bestIndex = company.companyIndex;
    }
  }
  return bestIndex;
}

export function computeMultiCompanyRouting(
  input: MultiCompanyRoutingInput
): MultiCompanyRoutingResult {
  const companies = input.companies.filter((c) => c.name.trim());
  if (input.tooManyCompanies || companies.length >= 5) {
    return {
      planCount: 1,
      mainCompanyIndex: companies[0]?.companyIndex ?? 0,
      foldInCompanyIndexes: [],
      someAnswersFlag: false,
      reason: "Five or more companies: route to a scoping call with no scored assessment.",
      scopingCallOnly: true,
    };
  }

  if (companies.length === 0) {
    return {
      planCount: 1,
      mainCompanyIndex: 0,
      foldInCompanyIndexes: [],
      someAnswersFlag: false,
      reason: "No companies provided.",
      scopingCallOnly: false,
    };
  }

  const sharing = input.sharing;
  const mainCompanyIndex = pickMainCompanyIndex(companies);
  const main = companies.find((c) => c.companyIndex === mainCompanyIndex) ?? companies[0];

  const foldInCompanyIndexes = companies
    .filter((c) => c.companyIndex !== mainCompanyIndex && totalEmployees(c) < 15)
    .map((c) => c.companyIndex);

  const someAnswersFlag =
    sharing.sharedDecisions === "some" || sharing.sharedHr === "some";

  if (sharing.sharedDecisions === "no" || sharing.sharedHr === "no") {
    return {
      planCount: 2,
      mainCompanyIndex,
      foldInCompanyIndexes,
      someAnswersFlag,
      reason:
        "Shared leadership or HR is not the same across companies, so we prepare two plans.",
      scopingCallOnly: false,
    };
  }

  const activeCompanies = companies.filter(
    (c) => c.companyIndex === mainCompanyIndex || !foldInCompanyIndexes.includes(c.companyIndex)
  );
  const nonMainActive = activeCompanies.filter((c) => c.companyIndex !== mainCompanyIndex);

  let twoPlansFromDifferences = false;
  for (const other of nonMainActive) {
    if (differenceCount(main, other, sharing) >= 2) {
      twoPlansFromDifferences = true;
      break;
    }
  }

  if (twoPlansFromDifferences) {
    return {
      planCount: 2,
      mainCompanyIndex,
      foldInCompanyIndexes,
      someAnswersFlag,
      reason:
        "At least one company differs from the main company on two or more of industry, states, handbook, payroll, or HR system.",
      scopingCallOnly: false,
    };
  }

  const foldNote =
    foldInCompanyIndexes.length > 0
      ? ` Companies with fewer than 15 employees (${foldInCompanyIndexes.join(", ")}) fold into the main plan.`
      : "";

  if (someAnswersFlag) {
    return {
      planCount: 1,
      mainCompanyIndex,
      foldInCompanyIndexes,
      someAnswersFlag: true,
      reason: `One plan based on shared leadership; confirm partial sharing on the call.${foldNote}`,
      scopingCallOnly: false,
    };
  }

  return {
    planCount: 1,
    mainCompanyIndex,
    foldInCompanyIndexes,
    someAnswersFlag: false,
    reason: `One plan: the same people lead HR and practices align across companies.${foldNote}`,
    scopingCallOnly: false,
  };
}