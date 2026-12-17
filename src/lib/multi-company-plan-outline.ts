import type { AssessmentCompany } from "@/lib/multi-company-data";
import type { MultiCompanyRoutingResult } from "@/lib/multi-company-routing";
import type { MultiCompanyScorecard } from "@/lib/multi-company-assessment";
import {
  PLAN_OUTLINE_SHARED_TRACK_TITLE,
  outlineFocusAreaNames,
  planOutlineFromScores,
  planOutlineResultsUrl,
  preparedForName,
  type PlanOutlineInput,
} from "@/lib/plan-outline";
import {
  defaultAreasFromCategories,
  planTrackCompanies,
  type PlanTrackCompany,
} from "@/lib/multi-company-plan";
import { scoreAssessment, type AssessmentScores } from "@/lib/scoring";
import type { CategoryId } from "@/lib/assessment-data";

function combinedScoresFromScorecard(
  scorecard: MultiCompanyScorecard,
  base: AssessmentScores
): AssessmentScores {
  if (!scorecard.combined.overallAvailable || scorecard.combined.overallPercent === null) {
    return { ...base, overallAvailable: false };
  }
  const tier = scorecard.combined.tier;
  return {
    ...base,
    percent: scorecard.combined.overallPercent,
    displayPercent: scorecard.combined.overallDisplayPercent,
    tier,
    overallAvailable: true,
    areasWorthExploring: scorecard.combined.categories
      .filter((category) => category.enough)
      .sort((a, b) => (a.percent ?? 0) - (b.percent ?? 0))
      .slice(0, 2),
    categories: scorecard.combined.categories,
  };
}

function focusNamesFromIds(categories: AssessmentScores["categories"], ids: CategoryId[]): string[] {
  return ids
    .map((id) => categories.find((category) => category.id === id)?.name)
    .filter((name): name is string => Boolean(name));
}

function outlineForTrack(input: {
  preparedFor: string;
  scores: AssessmentScores;
  focusAreaIds: CategoryId[];
  trackTitle: string;
  trackNote?: string;
  origin?: string;
  assessmentId?: string;
  now?: Date;
}): PlanOutlineInput | null {
  const focusAreaNames = focusNamesFromIds(input.scores.categories, input.focusAreaIds);
  if (focusAreaNames.length < 2) return null;
  const plan = planOutlineFromScores({
    scores: input.scores,
    firstName: input.preparedFor,
    origin: input.origin,
    assessmentId: input.assessmentId,
    now: input.now,
    focusAreaNames,
  });
  if (!plan) return null;
  return {
    ...plan,
    trackTitle: input.trackTitle,
    trackNote: input.trackNote,
  };
}

function foldInNote(track: PlanTrackCompany): string | undefined {
  if (!track.foldInNames.length) return undefined;
  const names = track.foldInNames.join(", ");
  return `Also covers ${names} (fewer than 15 employees, folded into this track).`;
}

export function multiCompanyOutlineTracks(input: {
  scorecard: MultiCompanyScorecard;
  routing: MultiCompanyRoutingResult;
  companies: AssessmentCompany[];
  firstName?: string;
  lastName?: string;
  origin?: string;
  assessmentId?: string;
  now?: Date;
  sharedAreas?: CategoryId[];
  companyAreas?: Record<string, CategoryId[]>;
}): PlanOutlineInput[] {
  const preparedFor = preparedForName(input.firstName, input.lastName);
  const combined = combinedScoresFromScorecard(
    input.scorecard,
    scoreAssessment({}, [])
  );
  const sharedIds =
    input.sharedAreas ??
    defaultAreasFromCategories(input.scorecard.combined.categories);
  const shared = outlineForTrack({
    preparedFor,
    scores: combined,
    focusAreaIds: sharedIds,
    trackTitle: PLAN_OUTLINE_SHARED_TRACK_TITLE,
    origin: input.origin,
    assessmentId: input.assessmentId,
    now: input.now,
  });
  const tracks: PlanOutlineInput[] = shared ? [shared] : [];

  const companyAreaMap = input.companyAreas ?? {};
  for (const track of planTrackCompanies(input.companies, input.routing)) {
    const column = input.scorecard.companies.find(
      (item) => item.companyIndex === track.companyIndex
    );
    if (!column) continue;
    const focusIds =
      companyAreaMap[String(track.companyIndex)] ??
      defaultAreasFromCategories(column.scores.categories);
    const companyOutline = outlineForTrack({
      preparedFor,
      scores: column.scores,
      focusAreaIds: focusIds,
      trackTitle: `Company track: ${track.name}`,
      trackNote: foldInNote(track),
      origin: input.origin,
      assessmentId: input.assessmentId,
      now: input.now,
    });
    if (companyOutline) tracks.push(companyOutline);
  }

  if (!tracks.length && combined.overallAvailable && combined.tier) {
    const fallback = planOutlineFromScores({
      scores: combined,
      firstName: input.firstName,
      lastName: input.lastName,
      origin: input.origin,
      assessmentId: input.assessmentId,
      now: input.now,
      focusAreaNames: outlineFocusAreaNames(combined),
    });
    if (fallback) {
      tracks.push({
        ...fallback,
        trackTitle: PLAN_OUTLINE_SHARED_TRACK_TITLE,
      });
    }
  }

  return tracks;
}

export function multiCompanyOutlineResultsUrl(origin?: string, assessmentId?: string): string {
  return planOutlineResultsUrl(origin, assessmentId);
}