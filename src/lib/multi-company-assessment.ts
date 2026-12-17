import type { LikertValue } from "@/lib/assessment-data";
import type { AssessmentCompany } from "@/lib/multi-company-data";
import { totalEmployees } from "@/lib/multi-company-data";
import { multiCompanyEnabledOnClient } from "@/lib/multi-company-client";
import { multiCompanyEnabled } from "@/lib/multi-company-flag";
import type { AssessmentRecord } from "@/lib/storage";
import {
  compareAreasWeakestToStrongest,
  resultCopy,
  scoreAssessment,
  tierForPercent,
  displayPercent,
  type AssessmentScores,
  type CategoryScore,
} from "@/lib/scoring";

export const BIG_GAP_POINTS = 15;

export const BIG_GAP_NOTE =
  "Your stronger company already does this well. We'll use its approach as the starting point for the other.";

export function companyKey(companyIndex: number): string {
  return String(companyIndex);
}

export function isActiveMultiCompanyAssessment(record: AssessmentRecord): boolean {
  const enabled =
    typeof window !== "undefined" ? multiCompanyEnabledOnClient() : multiCompanyEnabled();
  if (!enabled) return false;
  return (
    record.multiCompany.runsMultipleCompanies === "yes" &&
    !record.multiCompany.tooManyCompanies &&
    record.multiCompany.companies.length > 0
  );
}

export function likertForCompany(
  record: AssessmentRecord,
  companyIndex: number
): Record<string, LikertValue> {
  const key = companyKey(companyIndex);
  if (isActiveMultiCompanyAssessment(record) && record.likertByCompany[key]) {
    return record.likertByCompany[key]!;
  }
  return record.likert;
}

export function risksForCompany(record: AssessmentRecord, companyIndex: number): string[] {
  const key = companyKey(companyIndex);
  if (isActiveMultiCompanyAssessment(record) && record.risksByCompany[key]) {
    return record.risksByCompany[key]!;
  }
  return record.risks;
}

export function allRisksUnion(record: AssessmentRecord): string[] {
  if (!isActiveMultiCompanyAssessment(record)) return record.risks;
  const set = new Set<string>();
  for (const company of record.multiCompany.companies) {
    for (const id of risksForCompany(record, company.companyIndex)) {
      set.add(id);
    }
  }
  return Array.from(set);
}

export type CompanyScoreColumn = {
  companyIndex: number;
  name: string;
  headcount: number;
  scores: AssessmentScores;
  lowestAreaIds: CategoryScore["id"][];
};

export type CombinedCategoryScore = CategoryScore & {
  bigGap: boolean;
  bigGapNote: string | null;
};

export type MultiCompanyScorecard = {
  companies: CompanyScoreColumn[];
  combined: {
    overallPercent: number | null;
    overallDisplayPercent: number | null;
    tier: ReturnType<typeof tierForPercent> | null;
    tierLabel: string | null;
    overallAvailable: boolean;
    categories: CombinedCategoryScore[];
    lowestAreaIds: CategoryScore["id"][];
  };
};

function weightedAverage(
  entries: { weight: number; percent: number | null }[]
): number | null {
  let totalWeight = 0;
  let sum = 0;
  for (const entry of entries) {
    if (entry.percent === null || entry.weight <= 0) continue;
    totalWeight += entry.weight;
    sum += entry.percent * entry.weight;
  }
  if (totalWeight === 0) return null;
  return sum / totalWeight;
}

function lowestTwoAreas(categories: CategoryScore[]): CategoryScore["id"][] {
  return [...categories]
    .filter((category) => category.enough && category.percent !== null)
    .sort(compareAreasWeakestToStrongest)
    .slice(0, 2)
    .map((category) => category.id);
}

function areaHasBigGap(percents: (number | null)[]): boolean {
  const values = percents.filter((value): value is number => value !== null);
  if (values.length < 2) return false;
  const min = Math.min(...values);
  const max = Math.max(...values);
  return max - min >= BIG_GAP_POINTS;
}

export function scoreMultiCompanyAssessment(
  record: AssessmentRecord
): MultiCompanyScorecard | null {
  if (!isActiveMultiCompanyAssessment(record)) return null;

  const companies: CompanyScoreColumn[] = record.multiCompany.companies.map((company) => {
    const likert = likertForCompany(record, company.companyIndex);
    const risks = risksForCompany(record, company.companyIndex);
    const scores = scoreAssessment(likert, risks);
    return {
      companyIndex: company.companyIndex,
      name: company.name.trim() || `Company ${company.companyIndex + 1}`,
      headcount: totalEmployees(company),
      scores,
      lowestAreaIds: lowestTwoAreas(scores.categories),
    };
  });

  const combinedCategories: CombinedCategoryScore[] = companies[0]!.scores.categories.map(
    (_, index) => {
      const template = companies[0]!.scores.categories[index]!;
      const entries = companies.map((column) => ({
        weight: column.headcount,
        percent: column.scores.categories[index]?.percent ?? null,
      }));
      const combinedPercent = weightedAverage(entries);
      const percents = companies.map(
        (column) => column.scores.categories[index]?.percent ?? null
      );
      const enough = entries.some((entry) => entry.percent !== null);
      return {
        ...template,
        points: 0,
        scoredCount: 0,
        percent: combinedPercent,
        displayPercent:
          combinedPercent === null ? null : displayPercent(combinedPercent),
        enough,
        note: enough ? null : "Not enough information",
        bigGap: areaHasBigGap(percents),
        bigGapNote: areaHasBigGap(percents) ? BIG_GAP_NOTE : null,
      };
    }
  );

  const overallEntries = companies.map((column) => ({
    weight: column.headcount,
    percent: column.scores.percent,
  }));
  const combinedOverall = weightedAverage(overallEntries);
  const combinedTier = combinedOverall === null ? null : tierForPercent(combinedOverall);
  const combinedAvailable = companies.some((column) => column.scores.overallAvailable);

  return {
    companies,
    combined: {
      overallPercent: combinedOverall,
      overallDisplayPercent:
        combinedOverall === null ? null : displayPercent(combinedOverall),
      tier: combinedTier,
      tierLabel: combinedTier ? resultCopy(combinedTier).name : null,
      overallAvailable: combinedAvailable,
      categories: combinedCategories,
      lowestAreaIds: lowestTwoAreas(combinedCategories),
    },
  };
}

/** Persist main-company likert/risks on the legacy fields for systems scoring and email (until PR 3). */
export function flattenMultiCompanyAnswersForLegacyFields(
  record: AssessmentRecord,
  mainCompanyIndex: number
): AssessmentRecord {
  if (!isActiveMultiCompanyAssessment(record)) return record;
  const mainKey = companyKey(mainCompanyIndex);
  const likert = record.likertByCompany[mainKey] ?? record.likert;
  const risks = record.risksByCompany[mainKey] ?? record.risks;
  return { ...record, likert, risks };
}

export function updateLikertForCompany(
  record: AssessmentRecord,
  companyIndex: number,
  questionId: string,
  value: LikertValue
): Pick<AssessmentRecord, "likertByCompany"> {
  const key = companyKey(companyIndex);
  const current = { ...(record.likertByCompany[key] ?? {}) };
  current[questionId] = value;
  return {
    likertByCompany: { ...record.likertByCompany, [key]: current },
  };
}

export function copyStatementFromCompany(
  record: AssessmentRecord,
  fromIndex: number,
  toIndex: number,
  questionId: string
): Pick<AssessmentRecord, "likertByCompany"> | null {
  const value = likertForCompany(record, fromIndex)[questionId];
  if (!value) return null;
  return updateLikertForCompany(record, toIndex, questionId, value);
}

export function copyAreaFromReferenceCompany(
  record: AssessmentRecord,
  referenceIndex: number,
  questionIds: string[],
  targetCompanyIndexes?: number[]
): Pick<AssessmentRecord, "likertByCompany"> {
  const refLikert = likertForCompany(record, referenceIndex);
  const targets =
    targetCompanyIndexes ??
    record.multiCompany.companies
      .map((company) => company.companyIndex)
      .filter((index) => index !== referenceIndex);

  let next = { ...record.likertByCompany };
  for (const companyIndex of targets) {
    const key = companyKey(companyIndex);
    const row = { ...(next[key] ?? {}) };
    for (const questionId of questionIds) {
      const value = refLikert[questionId];
      if (value) row[questionId] = value;
    }
    next = { ...next, [key]: row };
  }
  return { likertByCompany: next };
}

export function updateRisksForCompany(
  record: AssessmentRecord,
  companyIndex: number,
  risks: string[]
): Pick<AssessmentRecord, "risksByCompany"> {
  const key = companyKey(companyIndex);
  return {
    risksByCompany: { ...record.risksByCompany, [key]: risks },
  };
}

export function mainCompanyForRecord(record: AssessmentRecord): AssessmentCompany | null {
  if (!isActiveMultiCompanyAssessment(record)) return null;
  const sorted = [...record.multiCompany.companies].sort((a, b) => {
    const diff = totalEmployees(b) - totalEmployees(a);
    if (diff !== 0) return diff;
    return a.companyIndex - b.companyIndex;
  });
  return sorted[0] ?? null;
}