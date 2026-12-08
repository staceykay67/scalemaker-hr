import { calendarPlanDocLine } from "@/lib/consult-plan-doc-format";
import type { IntakeAnswers } from "@/lib/consult-intake";
import type { ConsultRecord } from "@/lib/consult-store";

export const PREP_EVENT_PDF_NOTE = "Client plan PDFs will be added to this event.";

export function prepCompanyName(record: ConsultRecord, answers?: IntakeAnswers | null): string {
  return answers?.legalName?.trim() || record.customerName.trim() || record.email.trim() || "Client";
}

export function prepEventTitle(company: string, areas: string): string {
  const name = company.trim() || "Client";
  const areaLabel = areas.trim() || "areas not recorded";
  return `Prep: ${name} (${areaLabel})`;
}

export function clientWalkthroughDescription(input: {
  assessmentId: string;
  areaList: string;
  callLabel: string;
}): string {
  return [
    `Assessment ID: ${input.assessmentId}`,
    `Areas: ${input.areaList}`,
    `${input.callLabel} walkthrough`,
  ].join("\n");
}

export function prepEventDescription(input: {
  assessmentId: string;
  planDocUrl?: string | null;
}): string {
  return [
    calendarPlanDocLine(input.planDocUrl),
    `Assessment ID: ${input.assessmentId}`,
    PREP_EVENT_PDF_NOTE,
  ]
    .filter((line): line is string => Boolean(line))
    .join("\n");
}
