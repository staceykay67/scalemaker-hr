import { getVercelOidcTokenSync } from "@vercel/oidc";
import type { IntakeAnswers } from "@/lib/consult-intake";
import { intakeSummary } from "@/lib/consult-intake";
import { shouldFetchClientWebsite } from "@/lib/consult-website-intake";
import type { UnreadableWebsite } from "@/lib/consult-unreadable-website";
import { fetchPublicPageText } from "@/lib/public-page";

export type { UnreadableWebsite } from "@/lib/consult-unreadable-website";

export type PageReader = (
  website: string
) => Promise<{ ok: true; text: string } | { ok: false; reason: string }>;

export type DraftGenerator = (prompt: string) => Promise<string>;

/** Cheap language model from the installed AI Gateway catalog. */
export const DEFAULT_PLAN_DRAFT_MODEL = "openai/gpt-5-mini";

export function planDraftModel(): string {
  return process.env.AI_GATEWAY_MODEL?.trim() || DEFAULT_PLAN_DRAFT_MODEL;
}

/**
 * True when a gateway key is set, or when Vercel has an OIDC token in the
 * request header or VERCEL_OIDC_TOKEN. The header is how Functions receive
 * the token. It is not copied into the environment.
 */
export function planDraftConfigured(): boolean {
  if (process.env.AI_GATEWAY_API_KEY?.trim()) return true;
  try {
    return Boolean(getVercelOidcTokenSync().trim());
  } catch {
    return false;
  }
}

export function redactPlanDraftDetail(value: string): string {
  return value
    .replace(/Bearer\s+\S+/gi, "Bearer [redacted]")
    .replace(/eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g, "[redacted]")
    .replace(/https?:\/\/\S+/gi, "[url]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 240);
}

export function logPlanDraft(outcome: "generated" | "emailed" | "skipped", reason = ""): void {
  const detail = redactPlanDraftDetail(reason);
  if (outcome === "generated") {
    console.info("Plan draft generated.");
    return;
  }
  if (outcome === "emailed") {
    console.info("Plan draft emailed.");
    return;
  }
  console.info(detail ? `Plan draft skipped. ${detail}` : "Plan draft skipped.");
}

export async function defaultDraftGenerator(prompt: string): Promise<string> {
  if (!planDraftConfigured()) {
    throw new Error("The plan draft model is not configured.");
  }
  const model = planDraftModel();
  // A plain model id uses the AI Gateway provider, which calls getVercelOidcToken().
  const { generateText } = await import("ai");
  const result = await generateText({ model, prompt });
  return result.text.trim();
}

export function unreadableWebsiteHomepageNote(reason: string): string {
  return `Website could not be read: ${reason}`;
}

export function planDraftPrompt(input: {
  intakeText: string;
  areaNames: string[];
  scoresText: string;
  homepageText: string;
  systemsText?: string;
  multiCompanyBrief?: string;
}): string {
  const areas = input.areaNames.length ? input.areaNames.join(", ") : "Not recorded";
  const lines = [
    "Write a draft 90-day HR project plan for Stacey Kay at Scalemaker HR.",
    "The reader is Stacey, not the client. Do not address the client and do not include instructions to email the client.",
    "Use only the notes below. Do not invent employee names, medical details, or claim facts.",
    "Plain sentences. No em dashes or en dashes.",
    "",
    `Chosen areas: ${areas}`,
    "",
    "Assessment notes:",
    input.scoresText || "Scores were not available.",
    "",
    "HR tools map:",
    input.systemsText?.trim() || "No HR tools map was submitted.",
    "",
    "Business Profile:",
    input.intakeText,
    "",
    "Public homepage text:",
    input.homepageText || "No homepage text was available.",
  ];
  if (input.multiCompanyBrief?.trim()) {
    lines.push("", input.multiCompanyBrief.trim());
  }
  return lines.join("\n");
}

export async function preparePlanDraft(input: {
  answers: IntakeAnswers;
  areaNames: string[];
  scoresText: string;
  systemsText?: string;
  multiCompanyBrief?: string;
  generate?: DraftGenerator;
  readPage?: PageReader;
}): Promise<{ draft: string | null; note: string; unreadableWebsite: UnreadableWebsite | null }> {
  let homepageText = "";
  let unreadableWebsite: UnreadableWebsite | null = null;
  if (shouldFetchClientWebsite(input.answers)) {
    const readPage = input.readPage ?? ((website: string) => fetchPublicPageText(website));
    const page = await readPage(input.answers.website);
    if (!page.ok) {
      homepageText = unreadableWebsiteHomepageNote(page.reason);
      unreadableWebsite = { url: input.answers.website.trim(), reason: page.reason };
    } else {
      homepageText = page.text;
    }
  }

  const generate = input.generate ?? defaultDraftGenerator;
  if (!input.generate && !planDraftConfigured()) {
    const reason = shouldFetchClientWebsite(input.answers)
      ? "The homepage was read, but the plan draft model is not configured."
      : "No company website was provided, and the plan draft model is not configured.";
    const note = `The plan draft was not generated. ${reason}`;
    logPlanDraft("skipped", note);
    return { draft: null, note, unreadableWebsite };
  }

  try {
    const text = (
      await generate(
        planDraftPrompt({
          intakeText: intakeSummary(input.answers),
          areaNames: input.areaNames,
          scoresText: input.scoresText,
          systemsText: input.systemsText,
          homepageText,
          multiCompanyBrief: input.multiCompanyBrief,
        })
      )
    ).trim();
    if (!text) {
      const note = "The plan draft was not generated. The model returned an empty draft.";
      logPlanDraft("skipped", note);
      return { draft: null, note, unreadableWebsite };
    }
    logPlanDraft("generated");
    return { draft: text, note: "A plan draft was written for Stacey.", unreadableWebsite };
  } catch (error) {
    const detail = error instanceof Error ? error.message : "The draft model did not respond.";
    const note = "The plan draft was not generated. The draft model did not respond.";
    logPlanDraft("skipped", `${note} ${detail}`);
    return { draft: null, note, unreadableWebsite };
  }
}
