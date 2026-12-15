import {
  employeeBandFromCounts,
  type AssessmentCompany,
  type MultiCompanyState,
} from "@/lib/multi-company-data";
import {
  computeMultiCompanyRouting,
  pickMainCompanyIndex,
} from "@/lib/multi-company-routing";
import {
  flattenMultiCompanyAnswersForLegacyFields,
  isActiveMultiCompanyAssessment,
} from "@/lib/multi-company-assessment";
import type { AssessmentRecord } from "@/lib/storage";

export function ensureGroupId(state: MultiCompanyState): MultiCompanyState {
  if (state.groupId) return state;
  return { ...state, groupId: crypto.randomUUID() };
}

/** Sync main-company profile and legacy likert/risk fields before submit. */
export function syncProfileForMultiCompanyScoring(
  record: AssessmentRecord
): AssessmentRecord {
  if (record.multiCompany.runsMultipleCompanies !== "yes") return record;
  if (record.multiCompany.tooManyCompanies) return record;
  const state = ensureGroupId(record.multiCompany);
  const routing = computeMultiCompanyRouting({
    companies: state.companies,
    sharing: state.sharing,
    tooManyCompanies: state.tooManyCompanies,
  });
  const main =
    state.companies.find((company) => company.companyIndex === routing.mainCompanyIndex) ??
    state.companies[0];
  if (!main) {
    return { ...record, multiCompany: state };
  }
  const profile = profileFromMainCompany(main, record.profile);
  let next: AssessmentRecord = { ...record, profile, multiCompany: state };
  if (isActiveMultiCompanyAssessment(next)) {
    next = flattenMultiCompanyAnswersForLegacyFields(next, routing.mainCompanyIndex);
  }
  return next;
}

function profileFromMainCompany(
  main: AssessmentCompany,
  profile: Record<string, string>
): Record<string, string> {
  const ft = Number(main.fullTime) || 0;
  const pt = Number(main.partTime) || 0;
  return {
    ...profile,
    employees: employeeBandFromCounts(ft, pt),
    locations: main.locations || profile.locations || "",
    states: main.states || profile.states || "",
  };
}

export function mainCompanyIndexForRecord(record: AssessmentRecord): number {
  return pickMainCompanyIndex(record.multiCompany.companies);
}