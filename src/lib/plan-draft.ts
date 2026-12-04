import type { IntakeAnswers } from "@/lib/consult-intake";
import { intakeSummary } from "@/lib/consult-intake";
import { fetchPublicPageText } from "@/lib/public-page";

export type PageReader = (
  website: string
) => Promise<{ ok: true; text: string } | { ok: false; reason: string }>;

export type DraftGenerator = (prompt: string) => Promise<string>;

/** Cheap language model from the installed AI Gateway catalog. */
export const DEFAULT_PLAN_DRAFT_MODEL = "openai/gpt-5-mini";

export function planDraftModel(): string {
  return process.env.AI_GATEWAY_MODEL?.trim() || DEFAULT_PLAN_DRAFT_MODEL;
}

export function planDraftConfigured(): boolean {
  return Boolean(process.env.AI_GATEWAY_API_KEY?.trim() || process.env.VERCEL_OIDC_TOKEN?.trim());
}

export async function defaultDraftGenerator(prompt: string): Promise<string> {
  if (!planDraftConfigured()) {
    throw new Error("The plan draft model is not configured.");
  }
  const model = planDraftModel();
  const { generateText } = await import("ai");
  const result = await generateText({ model, prompt });
  return result.text.trim();
}

export function planDraftPrompt(input: {
  intakeText: string;
  areaNames: string[];
  scoresText: string;
  homepageText: string;
}): string {
  const areas = input.areaNames.length ? input.areaNames.join(", ") : "Not recorded";
  return [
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
    "Business Profile:",
    input.intakeText,
    "",
    "Public homepage text:",
    input.homepageText || "No homepage text was available.",
  ].join("\n");
}

export async function preparePlanDraft(input: {
  answers: IntakeAnswers;
  areaNames: string[];
  scoresText: string;
  generate?: DraftGenerator;
  readPage?: PageReader;
}): Promise<{ draft: string | null; note: string }> {
  let homepageText = "";
  if (input.answers.website.trim()) {
    const readPage = input.readPage ?? ((website: string) => fetchPublicPageText(website));
    const page = await readPage(input.answers.website);
    if (!page.ok) {
      return {
        draft: null,
        note: `The plan draft was not generated. The company website could not be read. ${page.reason}`,
      };
    }
    homepageText = page.text;
  }

  const generate = input.generate ?? defaultDraftGenerator;
  if (!input.generate && !planDraftConfigured()) {
    const reason = input.answers.website.trim()
      ? "The homepage was read, but the plan draft model is not configured."
      : "No company website was provided, and the plan draft model is not configured.";
    return { draft: null, note: `The plan draft was not generated. ${reason}` };
  }

  try {
    const text = (
      await generate(
        planDraftPrompt({
          intakeText: intakeSummary(input.answers),
          areaNames: input.areaNames,
          scoresText: input.scoresText,
          homepageText,
        })
      )
    ).trim();
    if (!text) {
      return { draft: null, note: "The plan draft was not generated. The model returned an empty draft." };
    }
    return { draft: text, note: "A plan draft was written for Stacey." };
  } catch {
    return { draft: null, note: "The plan draft was not generated. The draft model did not respond." };
  }
}
