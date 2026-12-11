import {
  emptyMultiCompanyState,
  emptySharing,
  employeeBandFromCounts,
  type AssessmentCompany,
  type MultiCompanySharing,
  type MultiCompanyState,
} from "@/lib/multi-company-data";
import { multiCompanyEnabled } from "@/lib/multi-company-flag";
import {
  computeMultiCompanyRouting,
  type MultiCompanyRoutingResult,
} from "@/lib/multi-company-routing";

export type MultiCompanyLeadBundle = {
  state: MultiCompanyState;
  routing: MultiCompanyRoutingResult;
};

function readString(value: unknown, max = 400): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function readCompany(raw: unknown, index: number): AssessmentCompany | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const source = raw as Record<string, unknown>;
  const name = readString(source.name, 120);
  if (!name) return null;
  return {
    companyIndex: typeof source.companyIndex === "number" ? source.companyIndex : index,
    name,
    industry: readString(source.industry, 120),
    fullTime: readString(source.fullTime, 20),
    partTime: readString(source.partTime, 20),
    states: readString(source.states, 200),
    locations: readString(source.locations, 80),
  };
}

function readSharing(raw: unknown): MultiCompanySharing {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return emptySharing();
  const source = raw as Record<string, unknown>;
  const readIndexes = (value: unknown) =>
    Array.isArray(value)
      ? value
          .map((item) => Number(item))
          .filter((item) => Number.isFinite(item))
          .slice(0, 8)
      : [];
  const readMap = (value: unknown) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    const map: Record<string, string> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (typeof entry === "string" && entry.trim()) map[key.slice(0, 4)] = entry.slice(0, 400);
    }
    return map;
  };
  const tri = (value: unknown): MultiCompanySharing["sharedDecisions"] => {
    const text = readString(value, 8).toLowerCase();
    if (text === "yes" || text === "no" || text === "some") return text;
    return "";
  };
  const ynMap = (value: unknown) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    const map: Record<string, "yes" | "no" | ""> = {};
    for (const [key, entry] of Object.entries(value)) {
      const text = readString(entry, 8).toLowerCase();
      if (text === "yes" || text === "no") map[key.slice(0, 4)] = text;
    }
    return map;
  };
  return {
    sharedDecisions: tri(source.sharedDecisions),
    sharedDecisionsCompanyIndexes: readIndexes(source.sharedDecisionsCompanyIndexes),
    sharedHr: tri(source.sharedHr),
    sharedHrCompanyIndexes: readIndexes(source.sharedHrCompanyIndexes),
    handbookByCompany: ynMap(source.handbookByCompany),
    payrollByCompany: ynMap(source.payrollByCompany),
    ownershipByCompany: readMap(source.ownershipByCompany),
  };
}

export function readMultiCompanyFromBody(body: unknown): MultiCompanyLeadBundle | null {
  if (!multiCompanyEnabled()) return null;
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const source = body as Record<string, unknown>;
  const raw = source.multiCompany;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const block = raw as Record<string, unknown>;
  const runs = readString(block.runsMultipleCompanies, 8).toLowerCase();
  if (runs !== "yes") return null;

  const companies = Array.isArray(block.companies)
    ? block.companies
        .map((item, index) => readCompany(item, index))
        .filter((item): item is AssessmentCompany => Boolean(item))
        .slice(0, 4)
    : [];

  const state: MultiCompanyState = {
    ...emptyMultiCompanyState(),
    runsMultipleCompanies: "yes",
    companies: companies.length ? companies : emptyMultiCompanyState().companies,
    sharing: readSharing(block.sharing),
    tooManyCompanies: block.tooManyCompanies === true,
    groupId: readString(block.groupId, 80) || null,
  };

  const routing = computeMultiCompanyRouting({
    companies: state.companies,
    sharing: state.sharing,
    tooManyCompanies: state.tooManyCompanies,
  });

  return { state, routing };
}

/** Map multi-company answers onto legacy profile fields for scoring until PR 2. */
export function legacyProfileFromMultiCompany(
  state: MultiCompanyState,
  routing: MultiCompanyRoutingResult,
  profile: Record<string, string>
): Record<string, string> {
  const main =
    state.companies.find((company) => company.companyIndex === routing.mainCompanyIndex) ??
    state.companies[0];
  if (!main) return profile;
  const ft = Number(main.fullTime) || 0;
  const pt = Number(main.partTime) || 0;
  return {
    ...profile,
    employees: employeeBandFromCounts(ft, pt),
    locations: main.locations || profile.locations || "",
    states: main.states || profile.states || "",
  };
}

export function companyNamesForLead(state: MultiCompanyState): string[] {
  return state.companies.map((company) => company.name.trim()).filter(Boolean);
}

export function formatRoutingForFormspree(routing: MultiCompanyRoutingResult): Record<string, string> {
  return {
    multiCompanyPlanCount: String(routing.planCount),
    multiCompanyMainIndex: String(routing.mainCompanyIndex),
    multiCompanyFoldIn: routing.foldInCompanyIndexes.join(", ") || "none",
    multiCompanySomeFlag: routing.someAnswersFlag ? "Yes" : "No",
    multiCompanyRoutingReason: routing.reason.slice(0, 500),
    multiCompanyScopingOnly: routing.scopingCallOnly ? "Yes" : "No",
  };
}