import type { CategoryId } from "@/lib/assessment-data";
import type { IntakeAnswers } from "@/lib/consult-intake";
import { intakeSummary } from "@/lib/consult-intake";
import type { StoredMultiCompany } from "@/lib/results-record";
import { decodeCompanyAreasParam } from "@/lib/multi-company-plan";
import {
  buildPlanDraftTrackContext,
  intakeTextForPlanDraft,
  planDraftTracksBrief,
} from "@/lib/plan-draft-tracks";

export function multiCompanyPlanDraftBrief(input: {
  answers: IntakeAnswers;
  multiCompany: StoredMultiCompany;
  sharedAreas: CategoryId[];
  companyAreas: Record<string, CategoryId[]>;
}): string | undefined {
  const intakeText =
    intakeTextForPlanDraft(input.answers, input.multiCompany.companies) ||
    intakeSummary(input.answers);
  const context = buildPlanDraftTrackContext({
    companies: input.multiCompany.companies,
    sharing: input.multiCompany.sharing,
    routing: input.multiCompany.routing,
    sharedAreas: input.sharedAreas,
    companyAreas: input.companyAreas,
    answers: input.answers,
  });
  return planDraftTracksBrief(context, intakeText);
}

export function sharedAndCompanyAreasFromConsult(record: {
  selectedAreas: string[];
  groupId?: string | null;
  sharedAreas?: string[] | null;
  companyAreas?: Record<string, CategoryId[]> | null;
}): { sharedAreas: CategoryId[]; companyAreas: Record<string, CategoryId[]> } {
  if (record.sharedAreas?.length || record.companyAreas) {
    return {
      sharedAreas: (record.sharedAreas ?? []) as CategoryId[],
      companyAreas: record.companyAreas ?? {},
    };
  }
  return {
    sharedAreas: record.selectedAreas as CategoryId[],
    companyAreas: {},
  };
}

export function parseCompanyAreasMetadata(encoded: string | undefined): Record<string, CategoryId[]> {
  if (!encoded?.trim()) return {};
  return decodeCompanyAreasParam(encoded);
}