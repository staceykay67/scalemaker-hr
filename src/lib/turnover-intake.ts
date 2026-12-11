import type { AssessmentCompany } from "@/lib/multi-company-data";
import type { IntakeAnswers } from "@/lib/consult-intake";

export const TURNOVER_LEAVERS_LABEL =
  "How many people left in the last 12 months?";
export const TURNOVER_LEAVERS_HINT =
  "We do not count people who transferred between your own companies.";

/** Whole-number leaver count (0-999999), not the legacy free-text turnover field. */
const LEAVER_COUNT = /^\d{1,6}$/;

export function isLeaverCount(value: string): boolean {
  return LEAVER_COUNT.test(value.trim());
}

/** Legacy intakes stored a percentage or narrative in `turnover` instead of a count. */
export function isLegacyTurnoverAnswer(turnover: string, turnoverLeavers: string): boolean {
  const leavers = turnoverLeavers.trim();
  if (leavers) return false;
  const text = turnover.trim();
  if (!text) return false;
  return !isLeaverCount(text);
}

export function headcountFtPt(fullTime: string, partTime: string): number {
  const ft = Number(fullTime) || 0;
  const pt = Number(partTime) || 0;
  return ft + pt;
}

/** leavers / headcount × 100, one decimal; null when headcount is 0. */
export function calculateTurnoverPercent(leavers: number, headcount: number): number | null {
  if (!Number.isFinite(leavers) || leavers < 0) return null;
  if (headcount <= 0) return null;
  const percent = (leavers / headcount) * 100;
  return Math.round(percent * 10) / 10;
}

export function formatTurnoverPercentLine(percent: number | null): string {
  if (percent === null) return "";
  return `About ${percent.toFixed(1)}% turnover`;
}

export function turnoverPercentFromStrings(leavers: string, fullTime: string, partTime: string): string {
  const count = Number(leavers);
  if (!isLeaverCount(leavers)) return "";
  const pct = calculateTurnoverPercent(count, headcountFtPt(fullTime, partTime));
  return pct === null ? "" : pct.toFixed(1);
}

export function weightedCombinedTurnoverPercent(
  companies: Pick<AssessmentCompany, "companyIndex" | "fullTime" | "partTime">[],
  leaversByIndex: Record<string, string>
): string {
  let totalHeadcount = 0;
  let totalLeavers = 0;
  for (const company of companies) {
    const key = String(company.companyIndex);
    const leaversRaw = leaversByIndex[key]?.trim() ?? "";
    if (!isLeaverCount(leaversRaw)) continue;
    const hc = headcountFtPt(company.fullTime, company.partTime);
    totalHeadcount += hc;
    totalLeavers += Number(leaversRaw);
  }
  const pct = calculateTurnoverPercent(totalLeavers, totalHeadcount);
  return pct === null ? "" : pct.toFixed(1);
}

export function turnoverSummaryLine(answers: IntakeAnswers): string {
  if (isLegacyTurnoverAnswer(answers.turnover, answers.turnoverLeavers)) {
    return answers.turnover.trim();
  }

  const byCompany = answers.turnoverLeaversByCompany ?? {};
  const companyKeys = Object.keys(byCompany).filter((key) => byCompany[key]?.trim());
  if (companyKeys.length > 0) {
    const lines: string[] = [];
    const names = answers.turnoverCompanyNames ?? {};
    for (const key of companyKeys.sort((a, b) => Number(a) - Number(b))) {
      const count = byCompany[key]?.trim() ?? "";
      const pct = answers.turnoverPercentByCompany?.[key];
      const pctPart = pct ? ` (${formatTurnoverPercentLine(Number(pct))})` : "";
      const label = names[key]?.trim() || `Company ${key}`;
      lines.push(`${label}: ${count} left${pctPart}`);
    }
    if (answers.turnoverPercentCombined) {
      lines.push(
        `Combined: ${formatTurnoverPercentLine(Number(answers.turnoverPercentCombined))}`
      );
    }
    return lines.join("; ");
  }

  const count = answers.turnoverLeavers.trim();
  if (!count) return answers.turnover.trim();
  const pct = answers.turnoverPercent.trim();
  if (pct) {
    return `${count} left (${formatTurnoverPercentLine(Number(pct))})`;
  }
  return `${count} left`;
}

export type TurnoverValidationCompanies = Pick<
  AssessmentCompany,
  "companyIndex" | "name" | "fullTime" | "partTime"
>[];

export type TurnoverValidationResult = {
  turnoverLeavers: string;
  turnoverPercent: string;
  turnover: string;
  turnoverLeaversByCompany: Record<string, string>;
  turnoverPercentByCompany: Record<string, string>;
  turnoverPercentCombined: string;
  fieldErrors: Partial<Record<"turnoverLeavers" | "turnover", string>>;
  companyErrors: Record<string, string>;
};

export function emptyTurnoverValidationResult(): TurnoverValidationResult {
  return {
    turnoverLeavers: "",
    turnoverPercent: "",
    turnover: "",
    turnoverLeaversByCompany: {},
    turnoverPercentByCompany: {},
    turnoverPercentCombined: "",
    fieldErrors: {},
    companyErrors: {},
  };
}

function readLeaversMap(source: Record<string, unknown>): Record<string, string> {
  const raw = source.turnoverLeaversByCompany;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const map: Record<string, string> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (typeof value === "string") map[key.slice(0, 4)] = value.trim().slice(0, 6);
  }
  return map;
}

export function validateTurnoverFields(
  source: Record<string, unknown>,
  answers: Pick<
    IntakeAnswers,
  "turnover" | "turnoverLeavers" | "headcountFullTime" | "headcountPartTime"
  >,
  options?: { multiCompanyCompanies?: TurnoverValidationCompanies | null }
): TurnoverValidationResult {
  const out = emptyTurnoverValidationResult();
  const legacyTurnover = typeof source.turnover === "string" ? source.turnover.trim() : answers.turnover.trim();
  const legacyLeavers = typeof source.turnoverLeavers === "string" ? source.turnoverLeavers.trim() : answers.turnoverLeavers.trim();

  const companies = options?.multiCompanyCompanies?.filter((c) => c.name.trim()) ?? [];
  const useMulti =
    companies.length >= 2;

  if (useMulti) {
    const map = readLeaversMap(source);
    const percentByCompany: Record<string, string> = {};
    let hasAny = false;
    for (const company of companies) {
      const key = String(company.companyIndex);
      const count = map[key] ?? "";
      if (!count && count !== "0") {
        out.companyErrors[key] = "Enter a whole number, or 0.";
        continue;
      }
      if (!isLeaverCount(count)) {
        out.companyErrors[key] = "Enter a whole number, or 0.";
        continue;
      }
      hasAny = true;
      map[key] = count;
      const pct = turnoverPercentFromStrings(count, company.fullTime, company.partTime);
      if (pct) percentByCompany[key] = pct;
    }
    if (Object.keys(out.companyErrors).length) {
      out.fieldErrors.turnoverLeavers = "Enter how many people left for each company.";
      return out;
    }
    if (!hasAny) {
      out.fieldErrors.turnoverLeavers = "Enter how many people left for each company.";
      return out;
    }
    out.turnoverLeaversByCompany = map;
    out.turnoverPercentByCompany = percentByCompany;
    out.turnoverPercentCombined = weightedCombinedTurnoverPercent(companies, map);
    return out;
  }

  if (isLegacyTurnoverAnswer(legacyTurnover, legacyLeavers)) {
    if (!legacyTurnover) {
      out.fieldErrors.turnoverLeavers = "Enter how many people left in the last 12 months.";
      return out;
    }
    if (legacyTurnover.length > 300) {
      out.fieldErrors.turnover = "Keep this answer under 300 characters.";
      return out;
    }
    out.turnover = legacyTurnover;
    return out;
  }

  const leavers = legacyLeavers || (isLeaverCount(legacyTurnover) ? legacyTurnover : "");
  if (!isLeaverCount(leavers)) {
    out.fieldErrors.turnoverLeavers = "Enter a whole number, or 0.";
    return out;
  }
  const ft = typeof source.headcountFullTime === "string" ? source.headcountFullTime : answers.headcountFullTime;
  const pt = typeof source.headcountPartTime === "string" ? source.headcountPartTime : answers.headcountPartTime;
  out.turnoverLeavers = leavers;
  out.turnoverPercent = turnoverPercentFromStrings(leavers, ft, pt);
  return out;
}

export function intakeTurnoverCompaniesFromStored(
  multi: { runsMultipleCompanies: "yes"; companies: AssessmentCompany[] } | null | undefined
): TurnoverValidationCompanies | null {
  if (!multi || multi.runsMultipleCompanies !== "yes") return null;
  const companies = multi.companies.filter((c) => c.name.trim());
  return companies.length >= 2 ? companies : null;
}