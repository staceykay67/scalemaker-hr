import type { CategoryScore } from "@/lib/scoring";

export const EVIDENCE_SELF_REPORTED_LABEL = "Self-reported";

export const EVIDENCE_LABELS_FOOTNOTE =
  "About these labels: Self-reported means this score comes from the answers you provided to the assessment. Partly checked means a Scalemaker consultant has reviewed some of your documents or records for that area. Verified means the HR Audit analyzed that area against your documents, records and interviews. A label shows what a score is based on. It does not change the score.";

export function shouldShowSelfReportedLabel(area: Pick<CategoryScore, "enough" | "displayPercent">): boolean {
  return area.enough && area.displayPercent !== null;
}

export function areaResultsListLine(area: CategoryScore): string {
  if (!shouldShowSelfReportedLabel(area)) {
    return `${area.name}: Not enough information`;
  }
  const note = area.note ? ` (${area.note})` : "";
  return `${area.name}: ${area.displayPercent}% · ${EVIDENCE_SELF_REPORTED_LABEL}${note}`;
}
