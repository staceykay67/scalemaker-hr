import type { CategoryId } from "@/lib/assessment-data";
import type { IntakeAnswers, YesNo } from "@/lib/consult-intake";
import type { AssessmentCompany, MultiCompanySharing } from "@/lib/multi-company-data";
import type { MultiCompanyIntakePack } from "@/lib/multi-company-intake";
import { multiCompanyIntakeSummary, resolvePerCompanyBlocks } from "@/lib/multi-company-intake";
import type { MultiCompanyRoutingResult } from "@/lib/multi-company-routing";
import { planTrackCompanies } from "@/lib/multi-company-plan";
import { PLAN_OUTLINE_SHARED_TRACK_TITLE } from "@/lib/plan-outline";
import {
  planTasksForAreas,
  type PlanTask,
  type PlanTaskScope,
} from "@/lib/plan-task-library";

export type CombinedHeadcountFlag = {
  id: string;
  title: string;
  detail: string;
};

export type PlanDraftTrack = {
  trackId: string;
  trackTitle: string;
  companyIndex?: number;
  companyName?: string;
  areaIds: CategoryId[];
  tasks: PlanTask[];
};

export type WorkloadStagingNote = {
  personLabel: string;
  assignedHours: number;
  availableHours: number;
  stagedTaskIds: string[];
};

export type PlanDraftTrackContext = {
  tracks: PlanDraftTrack[];
  flags: CombinedHeadcountFlag[];
  staging: WorkloadStagingNote[];
  ownerLabelExamples: string[];
  twoPlanSharedLeadership?: string;
};

function totalFt(companies: AssessmentCompany[]): number {
  return companies.reduce((sum, c) => sum + (Number(c.fullTime) || 0), 0);
}

function sharingLooksIntegrated(sharing: MultiCompanySharing): boolean {
  return sharing.sharedDecisions === "yes" || sharing.sharedHr === "yes";
}

export function combinedHeadcountFlags(input: {
  companies: AssessmentCompany[];
  sharing: MultiCompanySharing;
}): CombinedHeadcountFlag[] {
  const flags: CombinedHeadcountFlag[] = [];
  const combinedFt = totalFt(input.companies);
  const ownershipText = Object.values(input.sharing.ownershipByCompany ?? {}).join(" ");
  const familyOwnership = /spouse|child|parent|family|%/i.test(ownershipText);

  if (familyOwnership && combinedFt >= 50) {
    flags.push({
      id: "aca-50",
      title: "ACA employer mandate (50+ full-time and FTE)",
      detail:
        "Related owners may be counted together. Confirm with counsel whether you meet the 50-employee threshold.",
    });
  }
  if (familyOwnership && combinedFt >= 20) {
    flags.push({
      id: "cobra-20",
      title: "Federal COBRA (20+ employees)",
      detail: "Ownership ties may group employers. Confirm with counsel before assuming COBRA applies.",
    });
  }
  if (sharingLooksIntegrated(input.sharing)) {
    if (combinedFt >= 50) {
      flags.push({
        id: "fmla-50",
        title: "FMLA (50 employees at worksite or integrated enterprise)",
        detail: "Shared leadership and HR may support an integrated enterprise test. Confirm with counsel.",
      });
    }
    if (combinedFt >= 15) {
      flags.push({
        id: "title-vii-15",
        title: "Title VII / ADA (15 employees)",
        detail: "Integrated enterprise rules may combine headcount. Confirm with counsel.",
      });
    }
    if (combinedFt >= 100) {
      flags.push({
        id: "warn-100",
        title: "Federal WARN (100 employees)",
        detail: "Confirm with counsel whether WARN thresholds apply to your structure.",
      });
    }
  }
  for (const company of input.companies) {
    const ft = Number(company.fullTime) || 0;
    if (ft >= 1 && ft <= 19) {
      flags.push({
        id: `az-cont-${company.companyIndex}`,
        title: `Arizona state continuation (${company.name})`,
        detail:
          "Arizona continuation rules can apply to smaller employers. Confirm with counsel for this company.",
      });
    }
  }
  return flags;
}

function treatEitherAsShared(sharing: MultiCompanySharing): boolean {
  return sharing.sharedDecisions === "yes" && sharing.sharedHr === "yes";
}

function ownerLabel(role: string, companyName?: string): string {
  return companyName ? `${role} (${companyName})` : role;
}

export function buildPlanDraftTrackContext(input: {
  companies: AssessmentCompany[];
  sharing: MultiCompanySharing;
  routing: MultiCompanyRoutingResult;
  sharedAreas: CategoryId[];
  companyAreas: Record<string, CategoryId[]>;
  answers: IntakeAnswers;
}): PlanDraftTrackContext {
  const tracks: PlanDraftTrack[] = [];
  const treatShared = treatEitherAsShared(input.sharing);
  const trackCompanies = planTrackCompanies(input.companies, input.routing);

  if (input.sharedAreas.length) {
    tracks.push({
      trackId: "shared",
      trackTitle: PLAN_OUTLINE_SHARED_TRACK_TITLE,
      areaIds: input.sharedAreas,
      tasks: planTasksForAreas(input.sharedAreas, {
        multiCompany: true,
        trackKind: "shared",
        treatEitherAsShared: treatShared,
      }),
    });
  }

  for (const track of trackCompanies) {
    const areas = input.companyAreas[String(track.companyIndex)] ?? [];
    if (!areas.length) continue;
    tracks.push({
      trackId: `company-${track.companyIndex}`,
      trackTitle: `Company track: ${track.name}`,
      companyIndex: track.companyIndex,
      companyName: track.name,
      areaIds: areas,
      tasks: planTasksForAreas(areas, {
        multiCompany: true,
        trackKind: "company",
        treatEitherAsShared: treatShared,
      }),
    });
  }

  const flags = combinedHeadcountFlags({
    companies: input.companies,
    sharing: input.sharing,
  });

  const staging = workloadStagingNotes(input.answers, tracks);

  const ownerLabelExamples = tracks.flatMap((track) =>
    track.tasks.slice(0, 2).map((task) => ownerLabel(task.defaultOwnerRole, track.companyName))
  );

  let twoPlanSharedLeadership: string | undefined;
  if (input.routing.planCount === 2) {
    twoPlanSharedLeadership =
      "Shared leadership: list the same leaders' tasks from the other company plan on a Shared leadership page so their total load is visible across both plans.";
  }

  return {
    tracks,
    flags,
    staging,
    ownerLabelExamples,
    twoPlanSharedLeadership,
  };
}

function parseHours(text: string): number {
  const match = text.match(/(\d+(?:\.\d+)?)/);
  return match ? Number(match[1]) : 0;
}

export function workloadStagingNotes(
  answers: IntakeAnswers,
  tracks: PlanDraftTrack[]
): WorkloadStagingNote[] {
  const pack = answers.multiCompanyPack;
  if (!pack?.hrPeople?.length) return [];
  const taskHoursByTrack = tracks.map((track) => ({
    track,
    hours: track.tasks.reduce((sum, task) => sum + task.hours, 0),
  }));
  const notes: WorkloadStagingNote[] = [];
  for (const person of pack.hrPeople) {
    const available = parseHours(person.hoursPerWeek);
    if (available <= 0) continue;
    const assigned = taskHoursByTrack.reduce((sum, entry) => sum + entry.hours, 0);
    if (assigned <= available * 1.25) continue;
    const movable = tracks.flatMap((t) =>
      t.tasks.filter((task) => task.phase !== "Stabilize").map((task) => task.id)
    );
    const stagedCount = Math.ceil(movable.length * 0.3);
    notes.push({
      personLabel: person.name || "Lead HR contact",
      assignedHours: assigned,
      availableHours: available,
      stagedTaskIds: movable.slice(-stagedCount),
    });
  }
  return notes;
}

export function planDraftTracksBrief(context: PlanDraftTrackContext, intakeText: string): string {
  const lines: string[] = [
    "Multi-company plan tracks:",
    ...context.tracks.map(
      (track) =>
        `- ${track.trackTitle}: areas ${track.areaIds.join(", ") || "(none)"}; ${track.tasks.length} library tasks`
    ),
  ];
  if (context.flags.length) {
    lines.push("", "Combined-headcount flags (confirm with counsel):");
    for (const flag of context.flags) {
      lines.push(`- ${flag.title}: ${flag.detail}`);
    }
  }
  if (context.staging.length) {
    lines.push("", "Workload staging (over 25% threshold):");
    for (const note of context.staging) {
      lines.push(
        `- ${note.personLabel}: about ${note.assignedHours} task hours vs ${note.availableHours} hrs/wk available; stage tasks ${note.stagedTaskIds.join(", ") || "(none)"} to weeks 9-13 or Next 90 days. Compliance tasks stay in Stabilize.`
      );
    }
  }
  if (context.ownerLabelExamples.length) {
    lines.push("", "Owner label examples:");
    for (const label of context.ownerLabelExamples.slice(0, 6)) {
      lines.push(`- ${label}`);
    }
  }
  if (context.twoPlanSharedLeadership) {
    lines.push("", context.twoPlanSharedLeadership);
  }
  lines.push("", "Business Profile (multi-company):", intakeText);
  lines.push(
    "",
    "Role sheets: one sheet per person, grouped by company, with owner labels \"Role (Company)\" when companies differ."
  );
  return lines.join("\n");
}

export function intakeTextForPlanDraft(
  answers: IntakeAnswers,
  companies: AssessmentCompany[] | null
): string {
  if (answers.multiCompanyPack && companies && companies.length >= 2) {
    return multiCompanyIntakeSummary(answers.multiCompanyPack, companies);
  }
  return "";
}

export function resolveScopeForTask(
  task: { scope: PlanTaskScope },
  treatEitherAsShared: boolean
): "shared" | "per_company" {
  if (task.scope === "shared") return "shared";
  if (task.scope === "per_company") return "per_company";
  return treatEitherAsShared ? "shared" : "per_company";
}

export function roleSheetsHint(track: PlanDraftTrack): string {
  return track.companyName
    ? `Role sheets for ${track.companyName}: include tasks owned by shared leaders and "${track.companyName}" owners.`
    : "Shared track role sheets: list shared leaders without a company suffix.";
}

export function perCompanyClaimsFromPack(
  pack: MultiCompanyIntakePack | null | undefined,
  companies: AssessmentCompany[]
): Record<string, YesNo> {
  if (!pack) return {};
  const resolved = resolvePerCompanyBlocks(pack, companies);
  const out: Record<string, YesNo> = {};
  for (const company of companies) {
    out[String(company.companyIndex)] =
      resolved[String(company.companyIndex)]?.employeeRelationsMatter ?? "no";
  }
  return out;
}