/** Consultant-facing help copy (host mode only). Keep plain language, no em/en dashes. */

export const CONSULTANT_HOST_HELP_STORAGE_KEY = "smhr-consultant-host-help-seen-v1";

export type ConsultantHostStep = "assessment" | "results" | "checkout";

export const CONSULTANT_HOST_STEP_LABELS: Record<ConsultantHostStep, string> = {
  assessment: "Assessment",
  results: "Results",
  checkout: "Checkout",
};

export const CONSULTANT_HOST_HELP_STEPS = [
  "Start from your bookmark. You will see the green \"You are hosting\" bar.",
  "Go through the assessment with your client. Read each statement aloud and pick their answer.",
  "On the results page, pick the areas they want (2, 3 or 4). The price updates on its own.",
  "Choose the price: Full price, a percent off, or Complimentary.",
  "Type the client's name and email.",
  "Click \"Send checkout link to client\". They get an email and pay on their own phone or computer. You get a copy.",
  "Changed their mind before paying? Change the areas or discount and click Send again. The old link stops working.",
  "Complimentary? Click \"Finish for client\" instead. There is nothing to pay.",
  "When you are done, click \"End session\" before your next client.",
] as const;

export const CONSULTANT_HOST_HELP_TROUBLE = [
  "Link did not arrive: check spelling and click Send again.",
  "They want to pay later: the link works for about 24 hours.",
  "Fractional HR or an HR Audit: those are invoiced separately. Contact the office.",
  "Phone: (707) 722-5347",
] as const;

export const CONSULTANT_HOST_HELP_TITLE = "How to check out a client";
export const CONSULTANT_HOST_HELP_TROUBLE_TITLE = "If something goes wrong";