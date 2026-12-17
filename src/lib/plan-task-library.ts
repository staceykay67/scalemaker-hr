import tasksJson from "@/data/plan-task-library.json";
import type { CategoryId } from "@/lib/assessment-data";

export type PlanTaskScope = "shared" | "per_company" | "either";

export type PlanTask = {
  id: string;
  area: CategoryId;
  title: string;
  scope: PlanTaskScope;
  defaultOwnerRole: string;
  hours: number;
  phase: "Stabilize" | "Build" | "Embed";
  weekStart: number;
};

const LIBRARY: PlanTask[] = (tasksJson as PlanTask[]).map((task) => ({
  ...task,
  id: task.id.trim(),
}));

const BY_ID = new Map(LIBRARY.map((task) => [task.id, task]));

export function listPlanTasks(): readonly PlanTask[] {
  return LIBRARY;
}

/** Single-company lookups use task id only (scope tag is ignored). */
export function planTaskById(taskId: string): PlanTask | null {
  return BY_ID.get(taskId.trim()) ?? null;
}

export type TaskLookupOptions = {
  /** When false, only area filter applies (legacy single-company plan build). */
  multiCompany?: boolean;
  /** Resolved scope for "either" tasks when multi-company sharing answers say operations are shared. */
  treatEitherAsShared?: boolean;
  trackKind?: "shared" | "company";
};

function resolvedScope(task: PlanTask, options?: TaskLookupOptions): "shared" | "per_company" {
  if (task.scope === "shared") return "shared";
  if (task.scope === "per_company") return "per_company";
  if (options?.treatEitherAsShared) return "shared";
  return "per_company";
}

export function planTasksForArea(area: CategoryId, options?: TaskLookupOptions): PlanTask[] {
  return LIBRARY.filter((task) => {
    if (task.area !== area) return false;
    if (!options?.multiCompany) return true;
    const scope = resolvedScope(task, options);
    if (options.trackKind === "shared") return scope === "shared";
    if (options.trackKind === "company") return scope === "per_company" || task.scope === "either";
    return true;
  });
}

export function planTasksForAreas(areas: CategoryId[], options?: TaskLookupOptions): PlanTask[] {
  const seen = new Set<string>();
  const ordered: PlanTask[] = [];
  for (const area of areas) {
    for (const task of planTasksForArea(area, options)) {
      if (seen.has(task.id)) continue;
      seen.add(task.id);
      ordered.push(task);
    }
  }
  return ordered;
}