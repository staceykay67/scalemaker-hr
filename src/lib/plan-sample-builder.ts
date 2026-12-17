import type { CategoryId } from "@/lib/assessment-data";
import type { PlanDraftTrack, PlanDraftTrackContext } from "@/lib/plan-draft-tracks";
import type { PlanTask } from "@/lib/plan-task-library";
import { LEX_PREP_QUESTIONS } from "@/lib/consultant-guide-copy";

export type GanttLaneGroup = {
  laneGroupId: string;
  title: string;
  bars: Array<{
    taskId: string;
    title: string;
    weekStart: number;
    weekEnd: number;
    company: string;
    track: string;
    ownerRole: string;
  }>;
};

export type ChangeSheetRow = {
  taskId: string;
  title: string;
  company: string;
  track: string;
  ownerRole: string;
  phase: string;
  hours: number;
};

export type ConsultantGuideCompaniesSection = {
  title: string;
  lines: string[];
};

export const CHANGE_SHEET_COLUMNS = [
  "Task",
  "Company",
  "Track",
  "Owner",
  "Phase",
  "Hours",
] as const;

export function ganttLaneGroupsFromTracks(tracks: PlanDraftTrack[]): GanttLaneGroup[] {
  return tracks.map((track) => ({
    laneGroupId: track.trackId,
    title: track.trackTitle,
    bars: track.tasks.map((task) => barFromTask(task, track)),
  }));
}

function barFromTask(task: PlanTask, track: PlanDraftTrack) {
  const duration = Math.max(2, Math.ceil(task.hours / 4));
  return {
    taskId: task.id,
    title: task.title,
    weekStart: task.weekStart,
    weekEnd: task.weekStart + duration - 1,
    company: track.companyName ?? "Shared",
    track: track.trackTitle,
    ownerRole: track.companyName
      ? `${task.defaultOwnerRole} (${track.companyName})`
      : task.defaultOwnerRole,
  };
}

export function changeSheetRowsFromTracks(tracks: PlanDraftTrack[]): ChangeSheetRow[] {
  const rows: ChangeSheetRow[] = [];
  for (const track of tracks) {
    for (const task of track.tasks) {
      rows.push({
        taskId: task.id,
        title: task.title,
        company: track.companyName ?? "Shared",
        track: track.trackTitle,
        ownerRole: track.companyName
          ? `${task.defaultOwnerRole} (${track.companyName})`
          : task.defaultOwnerRole,
        phase: task.phase,
        hours: task.hours,
      });
    }
  }
  return rows;
}

export function consultantGuideCompaniesPage(input: {
  companyLines: Array<{
    name: string;
    lowestAreas: string;
    routingNote: string;
    sharedVsCompany: string;
    flags: string;
  }>;
  routingSummary: string;
}): ConsultantGuideCompaniesSection {
  const lines = [
    "Companies overview (consultant guide)",
    input.routingSummary,
    "",
    ...input.companyLines.flatMap((line) => [
      `Company: ${line.name}`,
      `  Lowest areas: ${line.lowestAreas}`,
      `  Shared vs company-specific: ${line.sharedVsCompany}`,
      `  Combined-headcount flags: ${line.flags}`,
      `  Routing: ${line.routingNote}`,
      "",
    ]),
    "Check before the call:",
    ...LEX_PREP_QUESTIONS.map((q) => `- ${q}`),
  ];
  return { title: "Companies", lines };
}

export function buildSamplePlanArtifact(context: PlanDraftTrackContext, areas: CategoryId[]): {
  areas: CategoryId[];
  laneGroups: GanttLaneGroup[];
  changeSheet: ChangeSheetRow[];
} {
  return {
    areas,
    laneGroups: ganttLaneGroupsFromTracks(context.tracks),
    changeSheet: changeSheetRowsFromTracks(context.tracks),
  };
}