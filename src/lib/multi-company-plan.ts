import type { CategoryId } from "@/lib/assessment-data";
import type { AssessmentCompany } from "@/lib/multi-company-data";
import {
  type MultiCompanyRoutingResult,
  computeMultiCompanyRouting,
} from "@/lib/multi-company-routing";
import {
  type MultiCompanyScorecard,
  scoreMultiCompanyAssessment,
} from "@/lib/multi-company-assessment";
import {
  EXTRA_COMPANY_AMOUNT,
  PLAN_MAX_AREAS,
  PLAN_MIN_AREAS,
  type PlanQuote,
  quotePlanAreas,
} from "@/lib/plan-pricing";
import { extraCompanyPriceLabel } from "@/lib/pricing-config";
import type { AssessmentRecord } from "@/lib/storage";
import type { CategoryScore } from "@/lib/scoring";

export const MULTI_COMPANY_SHARED_AREAS_HEADING = "Shared areas for your plan";
export const MULTI_COMPANY_SHARED_AREAS_HELPER =
  "These areas apply across your companies. We use your combined scores below.";
export const MULTI_COMPANY_COMPANY_AREAS_HEADING = "Areas for this company";
export const MULTI_COMPANY_COMPANY_AREAS_HELPER =
  "Choose 2 to 4 areas for this company's plan track.";
export const MULTI_COMPANY_TWO_PLAN_NOTE =
  "Because your companies differ enough on how HR runs, we prepare two plans. Your checkout includes the shared areas plus one plan per company listed below.";

export type PlanTrackCompany = {
  companyIndex: number;
  name: string;
  /** Companies folded into this track (under 15 employees). */
  foldInNames: string[];
};

export function routingForRecord(record: AssessmentRecord): MultiCompanyRoutingResult {
  return computeMultiCompanyRouting({
    companies: record.multiCompany.companies,
    sharing: record.multiCompany.sharing,
    tooManyCompanies: record.multiCompany.tooManyCompanies,
  });
}

/** Companies that get their own outline / area track (fold-ins are listed on the main track). */
export function planTrackCompanies(
  companies: AssessmentCompany[],
  routing: MultiCompanyRoutingResult
): PlanTrackCompany[] {
  const names = new Map(companies.map((company) => [company.companyIndex, company.name.trim()]));
  const foldSet = new Set(routing.foldInCompanyIndexes);
  const mainFoldIn = routing.foldInCompanyIndexes
    .map((index) => names.get(index) ?? "")
    .filter(Boolean);

  return companies
    .filter((company) => {
      if (company.companyIndex === routing.mainCompanyIndex) return true;
      return !foldSet.has(company.companyIndex);
    })
    .map((company) => ({
      companyIndex: company.companyIndex,
      name: company.name.trim() || `Company ${company.companyIndex + 1}`,
      foldInNames:
        company.companyIndex === routing.mainCompanyIndex ? mainFoldIn : [],
    }));
}

export function billableExtraCompanyCount(routing: MultiCompanyRoutingResult): number {
  return routing.planCount === 2 ? 1 : 0;
}

export function defaultAreasFromCategories(categories: CategoryScore[]): CategoryId[] {
  return [...categories]
    .filter((category) => category.enough)
    .sort((a, b) => (a.percent ?? 0) - (b.percent ?? 0))
    .slice(0, 2)
    .map((category) => category.id);
}

export function seedMultiCompanyAreaSelection(
  scorecard: MultiCompanyScorecard,
  routing: MultiCompanyRoutingResult
): { sharedAreas: CategoryId[]; companyAreas: Record<string, CategoryId[]> } {
  const sharedAreas = defaultAreasFromCategories(scorecard.combined.categories);
  const companyAreas: Record<string, CategoryId[]> = {};
  for (const track of planTrackCompanies(
    scorecard.companies.map((column) => ({
      companyIndex: column.companyIndex,
      name: column.name,
      industry: "",
      fullTime: "",
      partTime: "",
      states: "",
      locations: "",
    })),
    routing
  )) {
    if (track.companyIndex === routing.mainCompanyIndex && routing.planCount === 1) continue;
    const column = scorecard.companies.find((item) => item.companyIndex === track.companyIndex);
    if (!column) continue;
    companyAreas[String(track.companyIndex)] = defaultAreasFromCategories(column.scores.categories);
  }
  return { sharedAreas, companyAreas };
}

function readCompanyAreaMap(source: unknown): Record<string, CategoryId[]> | null {
  if (!source || typeof source !== "object" || Array.isArray(source)) return null;
  const map: Record<string, CategoryId[]> = {};
  for (const [key, value] of Object.entries(source)) {
    const quoted = quotePlanAreas(value);
    if (!quoted.ok) return null;
    map[key.slice(0, 4)] = quoted.quote.areas;
  }
  return map;
}

export type MultiCompanyPlanQuote = PlanQuote & {
  sharedAreas: CategoryId[];
  companyAreas: Record<string, CategoryId[]>;
  extraCompanyCount: number;
  extraCompanyAmountCents: number;
  groupId: string;
};

export function quoteMultiCompanyPlan(input: {
  sharedAreas: unknown;
  companyAreas?: unknown;
  routing: MultiCompanyRoutingResult;
  companies: AssessmentCompany[];
  groupId: string;
}): { ok: true; quote: MultiCompanyPlanQuote } | { ok: false; error: string } {
  const groupId = input.groupId.trim().slice(0, 80);
  if (!groupId) return { ok: false, error: "Open checkout from your assessment results." };

  const shared = quotePlanAreas(input.sharedAreas);
  if (!shared.ok) return shared;

  const companyAreas = readCompanyAreaMap(input.companyAreas) ?? {};
  const tracks = input.routing.planCount === 2;
  if (tracks) {
    const secondary = planTrackCompanies(input.companies, input.routing).filter(
      (track) => track.companyIndex !== input.routing.mainCompanyIndex
    );
    if (secondary.length === 0) {
      return { ok: false, error: "Choose areas for each company plan track." };
    }
    for (const track of secondary) {
      const areas = companyAreas[String(track.companyIndex)];
      if (!areas || areas.length < PLAN_MIN_AREAS || areas.length > PLAN_MAX_AREAS) {
        return { ok: false, error: `Choose at least 2 areas for ${track.name}.` };
      }
    }
  }

  const extraCompanyCount = billableExtraCompanyCount(input.routing);
  const extraCompanyAmountCents = extraCompanyCount * EXTRA_COMPANY_AMOUNT;
  const amountCents = shared.quote.amountCents + extraCompanyAmountCents;

  return {
    ok: true,
    quote: {
      ...shared.quote,
      amountCents,
      sharedAreas: shared.quote.areas,
      companyAreas,
      extraCompanyCount,
      extraCompanyAmountCents,
      groupId,
      totalLine:
        extraCompanyCount > 0
          ? `${shared.quote.totalLine} Includes ${extraCompanyCount} additional company plan(s)${
              extraCompanyAmountCents > 0 ? " at" : ":"
            } ${formatExtraCompanyPrice()}.`
          : shared.quote.totalLine,
    },
  };
}

export function formatExtraCompanyPrice(): string {
  return extraCompanyPriceLabel(EXTRA_COMPANY_AMOUNT);
}

export function encodeCompanyAreasParam(companyAreas: Record<string, CategoryId[]>): string {
  return Object.entries(companyAreas)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([index, areas]) => `${index}:${areas.join(",")}`)
    .join("|");
}

export function decodeCompanyAreasParam(raw: string): Record<string, CategoryId[]> {
  const map: Record<string, CategoryId[]> = {};
  if (!raw.trim()) return map;
  for (const part of raw.split("|")) {
    const [index, areasText] = part.split(":");
    if (!index || !areasText) continue;
    const quoted = quotePlanAreas(areasText.split(","));
    if (quoted.ok) map[index] = quoted.quote.areas;
  }
  return map;
}

export function scorecardForEmailRecord(record: AssessmentRecord): MultiCompanyScorecard | null {
  return scoreMultiCompanyAssessment(record);
}