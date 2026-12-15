import type { IntakeAnswers } from "@/lib/consult-intake";

export const WEBSITE_NONE_CHECKED_LINE = "Website: none (client checked no website)";
export const WEBSITE_NONE_BLANK_LINE = "Website: none (left blank)";

export const WEBSITE_HELPER_LINE =
  "We read your public website so your plan fits your business.";

export const WEBSITE_HOW_WE_USE_TITLE = "How we use your website";

export const WEBSITE_HOW_WE_USE_BULLETS = [
  "Before your call, we read your public website, and any public job posts, to learn about your industry, services, locations, and team.",
  "That helps us shape a 90-day plan that fits how you actually work.",
  "We only look at what anyone can see online. We never log in, ask for passwords, or change anything.",
  "What we learn stays private to your plan. We never share or sell it.",
  "No website? Just check \"We don't have a website\" and we'll work from your answers.",
] as const;

export function readNoWebsiteFromInput(source: Record<string, unknown>): boolean {
  if (source.noWebsite === true) return true;
  const raw = source.noWebsite;
  if (typeof raw === "string") return raw.trim().toLowerCase() === "true";
  return false;
}

export function shouldFetchClientWebsite(answers: IntakeAnswers): boolean {
  return !answers.noWebsite && Boolean(answers.website.trim());
}

export function staceyPlanWebsiteLine(answers: IntakeAnswers): string {
  if (answers.noWebsite) return WEBSITE_NONE_CHECKED_LINE;
  const url = answers.website.trim();
  if (!url) return WEBSITE_NONE_BLANK_LINE;
  return `Website: ${url}`;
}

export function planDocWebsiteDisplayLine(answers: IntakeAnswers): string {
  return staceyPlanWebsiteLine(answers);
}