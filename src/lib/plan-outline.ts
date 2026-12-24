import { CATEGORIES } from "@/lib/assessment-data";
import { EVIDENCE_LABELS_FOOTNOTE, EVIDENCE_SELF_REPORTED_LABEL } from "@/lib/evidence-labels";
import { bookingTimezone } from "@/lib/google-calendar-config";
import { resultCopy, type AssessmentScores } from "@/lib/scoring";

import { BRAND_TAGLINE } from "@/lib/marketing-copy";

export const PLAN_OUTLINE_TITLE = "90-Day Project Plan Outline";
export const PLAN_OUTLINE_TAGLINE = BRAND_TAGLINE;
export const PLAN_OUTLINE_INTRO_HEADING = "A first look at your 90-day plan";
export const PLAN_OUTLINE_FOCUS_HEADING = "Your focus areas";
export const PLAN_OUTLINE_COVER_HEADING = "What the full plan would cover";
export const PLAN_OUTLINE_COVER_SUB =
  "The big milestones for each focus area. The full plan breaks each one into tasks.";
export const PLAN_OUTLINE_PHASES_HEADING = "Your 90 days in three phases";
export const PLAN_OUTLINE_ADDS_HEADING = "What the full plan adds";
export const PLAN_OUTLINE_CTA_HEADING = "Want the full plan?";
export const PLAN_OUTLINE_CTA_BODY =
  "Let's walk through it together. Book a walkthrough call, and we will build your full 90-day plan for the areas you choose and adjust it to fit your business.";
export const PLAN_OUTLINE_CTA_LABEL = "Review your areas and book";
export const PLAN_OUTLINE_FOOTER_LEGAL = "Outline only. Confirm legal items with counsel.";
export const PLAN_OUTLINE_PAGE2_KICKER =
  "Here is how the 90 days are sequenced, and what you get when we build the full plan with you.";
export const PLAN_OUTLINE_PAGE2_RECAP =
  "The focus areas from page 1, with the score for each:";
export const OUTLINE_ATTACHMENT_NOTE = "Attached is a short outline of your 90-day plan.";

export const DEFAULT_OUTLINE_RESULTS_URL = "https://www.scalemakerhr.com/assessment";

const FOCUS_COUNT_WORDS: Record<number, string> = {
  2: "two",
  3: "three",
  4: "four",
};

export const AREA_MILESTONES: Record<
  string,
  { Stabilize: string; Build: string; Embed: string }
> = {
  "HR Foundation and Compliance": {
    Stabilize: "Check your employee files, I-9 forms and required posters, and list any gaps.",
    Build: "Write a short handbook with your core policies.",
    Embed: "Fix the gaps and check again to make sure the fixes held.",
  },
  "Leadership and Accountability": {
    Stabilize: "List who supervises people and what each one can decide.",
    Build: "Set regular 1:1 meetings and practice giving clear feedback.",
    Embed: "Check that 1:1s are happening and concerns get a next step.",
  },
  "Hiring, Onboarding and Retention": {
    Stabilize: "Find out which roles are hard to fill and why people leave.",
    Build: "Build a short hiring kit and a 30-day plan for new hires.",
    Embed: "Use the kit on your next hire and track turnover.",
  },
  "Performance and Employee Relations": {
    Stabilize: "Write down how you handle performance and concerns today.",
    Build: "Set simple, regular performance talks and clear steps for concerns.",
    Embed: "Run one full round of performance talks and track how many happened.",
  },
  "HR Systems and Internal Support": {
    Stabilize: "List where people records are kept and who can see them.",
    Build: "Clean up records and set a simple weekly HR routine.",
    Embed: "Train a backup and track how complete your records are.",
  },
  "Growth and Workforce Readiness": {
    Stabilize: "Write down your 12-month hiring numbers and the key roles you rely on.",
    Build: "Build a 12-month workforce plan and coverage notes for key roles.",
    Embed: "Test the plan on one real growth event and take the assessment again.",
  },
};

export const OUTLINE_PHASES = [
  {
    name: "Confirm and stabilize" as const,
    days: "Days 1 to 30",
    description: "See where you stand and fix the biggest gaps.",
    fill: "#D4E3DC",
  },
  {
    name: "Build" as const,
    days: "Days 31 to 60",
    description: "Put simple plans, tools and habits in place.",
    fill: "#DCE3D4",
  },
  {
    name: "Embed" as const,
    days: "Days 61 to 90",
    description: "Make the changes stick and check your progress.",
    fill: "#EEF1EB",
  },
];

export const FULL_PLAN_ADDS: { title: string; detail: string }[] = [
  { title: "Task by task steps", detail: "Simple steps for each task." },
  { title: "Owners", detail: "Who owns each task." },
  { title: "Weekly timeline", detail: "A 13-week roadmap of every task." },
  { title: "Role sheets", detail: "One page per role with its own tasks." },
  { title: "Resources", detail: "What each task needs: people, tools or money." },
  { title: "Consultant walkthrough", detail: "We review and adjust the plan with you." },
];

export type PlanOutlineArea = {
  name: string;
  percent: number | null;
};

export type PlanOutlineInput = {
  preparedFor: string;
  overallPercent: number;
  tierName: string;
  areas: PlanOutlineArea[];
  focusAreaNames: string[];
  resultsUrl: string;
  date?: Date;
  timeZone?: string;
  /** Multi-company PDF: shared track or company track heading. */
  trackTitle?: string;
  /** Fold-in companies shown inside the main track. */
  trackNote?: string;
};

export const PLAN_OUTLINE_SHARED_TRACK_TITLE = "Shared track (combined)";

export function shouldAttachPlanOutline(scores: AssessmentScores): boolean {
  return Boolean(
    scores.overallAvailable &&
      scores.displayPercent !== null &&
      scores.tier &&
      scores.areasWorthExploring.length > 0
  );
}

export function preparedForName(firstName?: string, lastName?: string): string {
  const name = [firstName?.trim(), lastName?.trim()].filter(Boolean).join(" ");
  return name || "you";
}

export function formatOutlineDate(date: Date, timeZone = bookingTimezone()): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    month: "2-digit",
    day: "2-digit",
    year: "numeric",
  }).formatToParts(date);
  const month = parts.find((part) => part.type === "month")?.value ?? "01";
  const day = parts.find((part) => part.type === "day")?.value ?? "01";
  const year = parts.find((part) => part.type === "year")?.value ?? "1970";
  return `${month}.${day}.${year}`;
}

export function planOutlineFilename(preparedFor: string, date: Date, timeZone?: string): string {
  const stamp = formatOutlineDate(date, timeZone);
  const name = preparedFor.replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim();
  if (!name || name.toLowerCase() === "you") return `${stamp} Plan outline.pdf`;
  return `${stamp} ${name} - Plan outline.pdf`;
}

export function planOutlineResultsUrl(origin?: string, assessmentId?: string): string {
  const base = (origin?.trim() || DEFAULT_OUTLINE_RESULTS_URL.replace(/\/assessment$/, "")).replace(
    /\/$/,
    ""
  );
  const url = new URL("/assessment/results", base);
  if (assessmentId?.trim()) url.searchParams.set("submission", assessmentId.trim());
  return url.toString();
}

export function outlineFocusAreaNames(scores: AssessmentScores): string[] {
  return scores.areasWorthExploring.map((area) => area.name);
}

export function planOutlineFromScores(input: {
  scores: AssessmentScores;
  firstName?: string;
  lastName?: string;
  origin?: string;
  assessmentId?: string;
  now?: Date;
  timeZone?: string;
  focusAreaNames?: string[];
}): PlanOutlineInput | null {
  const { scores } = input;
  if (!shouldAttachPlanOutline(scores) || scores.displayPercent === null || !scores.tier) {
    return null;
  }
  const focusAreaNames = input.focusAreaNames?.length
    ? input.focusAreaNames
    : outlineFocusAreaNames(scores);
  if (!focusAreaNames.length) return null;
  return {
    preparedFor: preparedForName(input.firstName, input.lastName),
    overallPercent: scores.displayPercent,
    tierName: resultCopy(scores.tier).name,
    areas: scores.categories.map((area) => ({
      name: area.name,
      percent: area.displayPercent,
    })),
    focusAreaNames,
    resultsUrl: planOutlineResultsUrl(input.origin, input.assessmentId),
    date: input.now,
    timeZone: input.timeZone,
  };
}

export function outlineIntroBody(input: PlanOutlineInput): string {
  const nWord = FOCUS_COUNT_WORDS[input.focusAreaNames.length] ?? String(input.focusAreaNames.length);
  return (
    `Thank you for taking the assessment. Your People & Growth Readiness Score is ${input.overallPercent}%: ${input.tierName}. ` +
    `Based on your scores, the ${nWord} areas below are worth exploring first. This outline shows what our full 90-day plan would cover for each one. ` +
    "The full plan then turns it into clear steps your team can follow."
  );
}

export function milestonesForArea(name: string): {
  Stabilize: string;
  Build: string;
  Embed: string;
} {
  return (
    AREA_MILESTONES[name] ?? {
      Stabilize: "",
      Build: "",
      Embed: "",
    }
  );
}

export function areaPercent(input: PlanOutlineInput, name: string): number | null {
  return input.areas.find((area) => area.name === name)?.percent ?? null;
}

export function knownAreaNames(): string[] {
  return CATEGORIES.map((category) => category.name);
}

export function planOutlinePlainText(input: PlanOutlineInput): string {
  const lines = [
    PLAN_OUTLINE_TITLE,
    `Prepared for ${input.preparedFor}`,
    PLAN_OUTLINE_TAGLINE,
    PLAN_OUTLINE_INTRO_HEADING,
    outlineIntroBody(input),
    PLAN_OUTLINE_FOCUS_HEADING,
    ...input.focusAreaNames.map((name, index) => {
      const percent = areaPercent(input, name);
      const score =
        percent === null ? "" : ` ${percent}% (${EVIDENCE_SELF_REPORTED_LABEL})`;
      return `FOCUS AREA ${index + 1} ${name}${score}`;
    }),
    EVIDENCE_SELF_REPORTED_LABEL,
    EVIDENCE_LABELS_FOOTNOTE,
    PLAN_OUTLINE_COVER_HEADING,
    PLAN_OUTLINE_COVER_SUB,
    ...input.focusAreaNames.flatMap((name) => {
      const ms = milestonesForArea(name);
      return [name, ms.Stabilize, ms.Build, ms.Embed];
    }),
    PLAN_OUTLINE_PHASES_HEADING,
    ...OUTLINE_PHASES.flatMap((phase) => [phase.name, phase.days, phase.description]),
    PLAN_OUTLINE_ADDS_HEADING,
    ...FULL_PLAN_ADDS.flatMap((item) => [item.title, item.detail]),
    PLAN_OUTLINE_CTA_HEADING,
    PLAN_OUTLINE_CTA_BODY,
    PLAN_OUTLINE_CTA_LABEL,
    PLAN_OUTLINE_FOOTER_LEGAL,
    PLAN_OUTLINE_PAGE2_KICKER,
    PLAN_OUTLINE_PAGE2_RECAP,
  ];
  return lines.join("\n");
}
