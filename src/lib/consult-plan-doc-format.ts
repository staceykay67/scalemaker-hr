import type { IntakeAnswers } from "@/lib/consult-intake";
import { intakeSummary } from "@/lib/consult-intake";
import {
  consultPlanDocUnreadableWebsiteNote,
  type UnreadableWebsite,
} from "@/lib/consult-unreadable-website";
import { planDocWebsiteDisplayLine } from "@/lib/consult-website-intake";
import { bookingTimezone } from "@/lib/google-calendar-config";
import type { ConsultRecord } from "@/lib/consult-store";

export type PlanDocBlock = {
  style: "TITLE" | "HEADING_1" | "HEADING_2" | "NORMAL";
  text: string;
};

export const CONSULT_PLAN_DRIVE_FOLDER = "Consult plans";

export const PLAN_DOC_INTERNAL_LABEL = "Plan draft (internal)";

export function consultPlanDocTitle(
  record: ConsultRecord,
  answers: IntakeAnswers
): string {
  const paid = record.paidAt ? new Date(record.paidAt) : new Date();
  const dateParts = new Intl.DateTimeFormat("en-US", {
    timeZone: bookingTimezone(),
    month: "2-digit",
    day: "2-digit",
    year: "numeric",
  }).formatToParts(paid);
  const month = dateParts.find((part) => part.type === "month")?.value ?? "01";
  const day = dateParts.find((part) => part.type === "day")?.value ?? "01";
  const year = dateParts.find((part) => part.type === "year")?.value ?? "1970";
  const dateLabel = `${month}.${day}.${year}`;
  const company =
    answers.legalName.trim() ||
    record.customerName.trim() ||
    "";
  return company ? `${dateLabel} ${company}` : dateLabel;
}

export function googleDocEditUrl(docId: string): string {
  return `https://docs.google.com/document/d/${encodeURIComponent(docId)}/edit`;
}

function clientInfoLines(answers: IntakeAnswers, record: ConsultRecord): string[] {
  return [
    `Legal name: ${answers.legalName || "(not provided)"}`,
    `Contact email: ${record.email}`,
    planDocWebsiteDisplayLine(answers),
    `Industry: ${answers.industry || "(not provided)"}`,
    `States and locations: ${answers.statesLocations || "(not provided)"}`,
    `Assessment company name: ${record.customerName || "(not provided)"}`,
  ];
}

function planDraftSections(draft: string): PlanDocBlock[] {
  const blocks: PlanDocBlock[] = [{ style: "HEADING_1", text: "90-day plan" }];
  const lines = draft.replace(/\r\n/g, "\n").split("\n");
  const sectionMatchers = [
    { re: /^days?\s*1[\s-]*30\b/i, title: "Days 1-30" },
    { re: /^days?\s*31[\s-]*60\b/i, title: "Days 31-60" },
    { re: /^days?\s*61[\s-]*90\b/i, title: "Days 61-90" },
  ];
  let buffer: string[] = [];
  let currentHeading: string | null = null;

  function flushParagraph() {
    const text = buffer.join("\n").trim();
    buffer = [];
    if (!text) return;
    if (currentHeading) {
      blocks.push({ style: "HEADING_2", text: currentHeading });
      currentHeading = null;
    }
    blocks.push({ style: "NORMAL", text });
  }

  for (const line of lines) {
    const match = sectionMatchers.find((item) => item.re.test(line.trim()));
    if (match) {
      flushParagraph();
      currentHeading = match.title;
      const remainder = line.replace(match.re, "").trim();
      if (remainder) buffer.push(remainder);
      continue;
    }
    buffer.push(line);
  }
  flushParagraph();
  if (blocks.length === 1) {
    blocks.push({ style: "NORMAL", text: draft.trim() });
  }
  return blocks;
}

export function consultPlanDocBlocks(input: {
  record: ConsultRecord;
  answers: IntakeAnswers;
  draft: string;
  areaNames: string[];
  unreadableWebsite?: UnreadableWebsite | null;
}): PlanDocBlock[] {
  const areas =
    input.areaNames.length > 0 ? input.areaNames.join(", ") : "Not recorded";
  const unreadableNote =
    input.unreadableWebsite && !input.answers.noWebsite
      ? consultPlanDocUnreadableWebsiteNote(input.unreadableWebsite)
      : null;
  const blocks: PlanDocBlock[] = [
    ...(unreadableNote ? [{ style: "NORMAL" as const, text: unreadableNote }] : []),
    { style: "HEADING_1", text: "Client info" },
    { style: "NORMAL", text: [...clientInfoLines(input.answers, input.record), `Focus areas: ${areas}`].join("\n") },
    { style: "HEADING_1", text: "90-day goal" },
    {
      style: "NORMAL",
      text: input.answers.ninetyDayWin.trim() || "(not provided at booking)",
    },
    ...planDraftSections(input.draft),
    { style: "HEADING_1", text: "Answers summary" },
    { style: "NORMAL", text: intakeSummary(input.answers) },
  ];
  return blocks.filter((block) => block.text.trim().length > 0);
}

export function calendarPlanDocLine(docUrl: string | null | undefined): string | null {
  const url = docUrl?.trim();
  if (!url) return null;
  return `${PLAN_DOC_INTERNAL_LABEL}: ${url}`;
}

export function stripInternalPlanDocLines(description: string): string {
  return description
    .replace(/\r\n/g, "\n")
    .split("\n")
    .filter((row) => !row.trimStart().startsWith(`${PLAN_DOC_INTERNAL_LABEL}:`))
    .join("\n")
    .trimEnd();
}

export function descriptionHasInternalPlanDoc(description: string): boolean {
  return description
    .replace(/\r\n/g, "\n")
    .split("\n")
    .some((row) => row.trimStart().startsWith(`${PLAN_DOC_INTERNAL_LABEL}:`));
}

export function mergeCalendarPlanDocLine(description: string, docUrl: string | null | undefined): string {
  const line = calendarPlanDocLine(docUrl);
  if (!line) return description;
  const withoutPlan = stripInternalPlanDocLines(description);
  return withoutPlan ? `${withoutPlan}\n${line}` : line;
}

/** HTML preview for screenshots and tests (not sent to clients). */
export function consultPlanDocHtmlPreview(
  blocks: PlanDocBlock[],
  options?: { documentTitle?: string }
): string {
  const titleBlock =
    options?.documentTitle?.trim() ?
      `<h1 style="font-family:Georgia,serif;color:#0b422c;margin:0 0 20px;font-size:22px;">${options.documentTitle
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")}</h1>`
    : "";
  const parts = blocks.map((block) => {
    const escaped = block.text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
    if (block.style === "TITLE") {
      return `<h1 style="font-family:Georgia,serif;color:#0b422c;margin:0 0 12px;">${escaped}</h1>`;
    }
    if (block.style === "HEADING_1") {
      return `<h2 style="font-family:Arial,sans-serif;color:#0b422c;margin:24px 0 8px;font-size:18px;">${escaped}</h2>`;
    }
    if (block.style === "HEADING_2") {
      return `<h3 style="font-family:Arial,sans-serif;color:#0b422c;margin:16px 0 6px;font-size:15px;">${escaped}</h3>`;
    }
    return `<p style="font-family:Georgia,serif;line-height:1.5;margin:0 0 12px;white-space:pre-wrap;">${escaped}</p>`;
  });
  return `<!DOCTYPE html><html lang="en"><body style="margin:24px;color:#1c1c1c;max-width:720px;">${titleBlock}${parts.join("")}</body></html>`;
}