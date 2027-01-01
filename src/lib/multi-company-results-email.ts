import { insufficientResultsCloseParts } from "@/lib/assessment-resume-close";
import {
  PLAN_CREDIT_PAY,
  PLAN_EMAIL_LINK_LABEL,
  PLAN_OFFER_DETAIL,
  PLAN_OFFER_HEADING,
  PLAN_RATE_LINE,
} from "@/lib/plan-pricing";
import { shouldAttachPlanOutline } from "@/lib/plan-outline";
import {
  DONT_KNOW_LABEL,
  INSUFFICIENT_OVERALL_MESSAGE,
  RESULTS_CAVEAT,
  compareAreasWeakestToStrongest,
  limitedInformationNote,
  resultCopy,
  type AssessmentScores,
} from "@/lib/scoring";
import {
  EVIDENCE_LABELS_FOOTNOTE,
  EVIDENCE_SELF_REPORTED_LABEL,
  areaResultsListLine,
} from "@/lib/evidence-labels";
import { CONTACT_EMAIL, CREDENTIALS_LINE } from "@/lib/site-contact";
import type { MultiCompanyRoutingResult } from "@/lib/multi-company-routing";
import {
  type MultiCompanyScorecard,
  BIG_GAP_NOTE,
} from "@/lib/multi-company-assessment";
import { MULTI_COMPANY_TWO_PLAN_NOTE } from "@/lib/multi-company-plan";
import {
  PLAN_INCLUDED_HEADING,
  PLAN_INCLUDED_ITEMS,
  RESULTS_SITE,
  scoredPlanOfferLead,
  scoredPlanOfferText,
  type ProspectEmail,
} from "@/lib/results-email";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function listHtml(title: string, items: string[]): string {
  if (!items.length) return "";
  const rows = items.map((item) => `<li>${escapeHtml(item)}</li>`).join("");
  return `<p style="font-weight:700;color:#0b422c;">${escapeHtml(title)}</p><ul>${rows}</ul>`;
}

function evidenceTagHtml(): string {
  return `<span style="display:inline-block;font-family:Montserrat,Arial,sans-serif;font-size:11px;font-weight:600;color:#0b422c;background:#e0e4db;border-radius:4px;padding:2px 6px;">${escapeHtml(EVIDENCE_SELF_REPORTED_LABEL)}</span>`;
}

function evidenceFootnoteHtml(): string {
  return `<p style="font-size:11px;line-height:1.5;color:#4a5c52;margin-top:8px;">${escapeHtml(EVIDENCE_LABELS_FOOTNOTE)}</p>`;
}

function layoutHtml(input: { greetingName: string; thanks: string; blocks: string[] }): string {
  return `<!DOCTYPE html>
<html lang="en">
<body style="margin:0;background:#f6f4ef;color:#1c1c1c;font-family:Georgia,serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6f4ef;padding:24px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #e4e0d8;border-radius:12px;">
        <tr><td style="background:#0b422c;color:#ffffff;padding:20px 24px;font-family:Arial,sans-serif;font-size:14px;letter-spacing:0.04em;">SCALEMAKER HR</td></tr>
        <tr><td style="padding:24px;font-size:16px;line-height:1.5;">
          <p>Hello ${escapeHtml(input.greetingName)},</p>
          <p>${escapeHtml(input.thanks)}</p>
          ${input.blocks.join("\n")}
          <p style="margin-top:24px;">
            ${escapeHtml(CREDENTIALS_LINE)}<br />
            Founder, Scalemaker HR<br />
            <a href="mailto:${CONTACT_EMAIL}" style="color:#0b422c;">${CONTACT_EMAIL}</a><br />
            <a href="${RESULTS_SITE}" style="color:#0b422c;">${RESULTS_SITE}</a>
          </p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

function planIncludedHtml(): string {
  const rows = PLAN_INCLUDED_ITEMS.map(
    (item) => `<li><strong>${escapeHtml(item.label)}:</strong> ${escapeHtml(item.description)}</li>`
  ).join("");
  return `<p style="font-weight:700;color:#0b422c;">${escapeHtml(PLAN_INCLUDED_HEADING)}</p><ul>${rows}</ul>`;
}

function resultsOfferUrl(origin: string | undefined, assessmentId?: string): string {
  const base = (origin?.trim() || "http://127.0.0.1:43127").replace(/\/$/, "");
  const url = new URL("/assessment/results", base);
  if (assessmentId?.trim()) url.searchParams.set("submission", assessmentId.trim());
  return url.toString();
}

function scorecardText(scorecard: MultiCompanyScorecard): string[] {
  const lines = ["Scorecard by company", ""];
  for (const company of scorecard.companies) {
    const band = company.scores.tier ? resultCopy(company.scores.tier).name : null;
  if (company.scores.overallAvailable && company.scores.displayPercent !== null && band) {
      lines.push(
        `${company.name}: ${company.scores.displayPercent}% (${band})`
      );
    } else {
      lines.push(`${company.name}: Not enough information for an overall score`);
    }
    const areas = [...company.scores.categories]
      .sort(compareAreasWeakestToStrongest)
      .map(areaResultsListLine);
    lines.push("Areas:", ...areas.map((line) => `- ${line}`), "");
  }
  if (scorecard.combined.overallAvailable && scorecard.combined.overallDisplayPercent !== null) {
    lines.push(
      `Combined (headcount-weighted): ${scorecard.combined.overallDisplayPercent}%${
        scorecard.combined.tierLabel ? ` (${scorecard.combined.tierLabel})` : ""
      }`
    );
  }
  const bigGaps = scorecard.combined.categories.filter((category) => category.bigGap);
  if (bigGaps.length) {
    lines.push("", BIG_GAP_NOTE);
  }
  return lines;
}

function scorecardHtml(scorecard: MultiCompanyScorecard): string[] {
  const blocks: string[] = [
    `<p style="font-weight:700;color:#0b422c;">Scorecard by company</p>`,
  ];
  for (const company of scorecard.companies) {
    const band = company.scores.tier ? resultCopy(company.scores.tier).name : null;
    const headline =
      company.scores.overallAvailable && company.scores.displayPercent !== null && band
        ? `${escapeHtml(company.name)}: ${company.scores.displayPercent}% (${escapeHtml(band)})`
        : `${escapeHtml(company.name)}: Not enough information for an overall score`;
    blocks.push(`<p style="font-weight:600;color:#0b422c;">${headline}</p>`);
    const areas = [...company.scores.categories]
      .sort(compareAreasWeakestToStrongest)
      .map(areaResultsListLine);
    blocks.push(listHtml("Areas", areas).replace(/<p style="font-weight:700/, '<p style="font-weight:600;font-size:14px'));
  }
  if (scorecard.combined.overallAvailable && scorecard.combined.overallDisplayPercent !== null) {
    blocks.push(
      `<p style="font-weight:600;color:#0b422c;">Combined (headcount-weighted): ${scorecard.combined.overallDisplayPercent}%${
        scorecard.combined.tierLabel
          ? ` (${escapeHtml(scorecard.combined.tierLabel)})`
          : ""
      }</p>`
    );
  }
  return blocks;
}

function planOfferParts(input: {
  scores: AssessmentScores;
  assessmentId?: string;
  origin?: string;
  routing: MultiCompanyRoutingResult;
}): { text: string[]; html: string[] } {
  if (!input.scores.overallAvailable || input.scores.areasWorthExploring.length < 2) {
    const close = insufficientResultsCloseParts({
      origin: input.origin,
      assessmentId: input.assessmentId,
    });
    return { text: close.text, html: close.html };
  }
  const [first, second] = input.scores.areasWorthExploring;
  const url = resultsOfferUrl(input.origin, input.assessmentId);
  const lead = scoredPlanOfferLead(first.name, second.name);
  return {
    text: [
      ...(input.routing.planCount === 2 ? [MULTI_COMPANY_TWO_PLAN_NOTE, ""] : []),
      ...scoredPlanOfferText(first.name, second.name, url),
    ],
    html: [
      ...(input.routing.planCount === 2
        ? [`<p>${escapeHtml(MULTI_COMPANY_TWO_PLAN_NOTE)}</p>`]
        : []),
      `<p style="font-weight:700;color:#0b422c;">${escapeHtml(PLAN_OFFER_HEADING)}</p>`,
      `<p>${escapeHtml(lead)}</p>`,
      planIncludedHtml(),
      `<p>${escapeHtml("You can add a third or fourth area on your results page before you pay.")}</p>`,
      `<p>${escapeHtml(PLAN_RATE_LINE)}</p>`,
      `<p>${escapeHtml(PLAN_OFFER_DETAIL)}</p>`,
      `<p>${escapeHtml(PLAN_CREDIT_PAY)}</p>`,
      `<p><a href="${escapeHtml(url)}" style="display:inline-block;background:#0b422c;color:#ffffff;text-decoration:none;padding:12px 18px;border-radius:8px;font-family:Arial,sans-serif;font-weight:700;">${escapeHtml(PLAN_EMAIL_LINK_LABEL)}</a></p>`,
    ].filter(Boolean),
  };
}

export function renderMultiCompanyProspectResultsEmail(input: {
  firstName?: string;
  lastName?: string;
  email?: string;
  assessmentId?: string;
  origin?: string;
  scorecard: MultiCompanyScorecard;
  routing: MultiCompanyRoutingResult;
  /** Combined scores for plan offer and outline attachment gating. */
  combinedScores: AssessmentScores;
}): ProspectEmail {
  const greetingName = input.firstName?.trim() || "there";
  const thanks = `Thank you for completing the People & Growth Readiness Assessment.`;
  const offer = planOfferParts({
    scores: input.combinedScores,
    assessmentId: input.assessmentId,
    origin: input.origin,
    routing: input.routing,
  });
  const limited = input.combinedScores.limitedInformation
    ? limitedInformationNote(input.combinedScores.dontKnowCount, input.combinedScores.scoredCount)
    : null;
  const clarify =
    input.combinedScores.dontKnowCount > 0
      ? [
          input.combinedScores.dontKnowCount === 1
            ? `You marked 1 statement as ${DONT_KNOW_LABEL}. That is a useful topic to clarify:`
            : `You marked ${input.combinedScores.dontKnowCount} statements as ${DONT_KNOW_LABEL}. Those are useful topics to clarify:`,
          ...input.combinedScores.dontKnowStatements.map((item) => `- ${item.text}`),
        ]
      : [];

  const signature = [CREDENTIALS_LINE, "Founder, Scalemaker HR", CONTACT_EMAIL, RESULTS_SITE];

  if (
    !input.combinedScores.overallAvailable ||
    input.combinedScores.displayPercent === null ||
    !input.combinedScores.tier
  ) {
    const subject = "Your People & Growth assessment";
    const explanation = [
      INSUFFICIENT_OVERALL_MESSAGE,
      `Scored statements (combined): ${input.combinedScores.scoredCount} of 18.`,
    ];
    const text = [
      `Hello ${greetingName},`,
      "",
      thanks,
      "",
      ...explanation,
      "",
      ...scorecardText(input.scorecard),
      "",
      EVIDENCE_LABELS_FOOTNOTE,
      "",
      limited,
      limited ? "" : null,
      ...clarify,
      clarify.length ? "" : null,
      ...offer.text,
      "",
      ...signature,
    ]
      .filter((line): line is string => line !== null)
      .join("\n");

    return {
      kind: "insufficient",
      subject,
      text,
      html: layoutHtml({
        greetingName,
        thanks,
        blocks: [
          ...explanation.map((line) => `<p>${escapeHtml(line)}</p>`),
          ...scorecardHtml(input.scorecard),
          evidenceFootnoteHtml(),
          limited ? `<p>${escapeHtml(limited)}</p>` : "",
          ...offer.html,
        ],
      }),
    };
  }

  const band = resultCopy(input.combinedScores.tier);
  const scoreLine = `Your combined People & Growth Readiness Score is ${input.combinedScores.displayPercent}%: ${band.name}`;
  const subject = scoreLine;
  const exploring = input.combinedScores.areasWorthExploring.map(areaResultsListLine);

  const text = [
    `Hello ${greetingName},`,
    "",
    thanks,
    "",
    scoreLine,
    EVIDENCE_SELF_REPORTED_LABEL,
    "",
    ...scorecardText(input.scorecard),
    "",
    "Combined areas worth exploring:",
    ...exploring.map((line) => `- ${line}`),
    "",
    EVIDENCE_LABELS_FOOTNOTE,
    "",
    RESULTS_CAVEAT,
    "",
    limited,
    limited ? "" : null,
    ...clarify,
    clarify.length ? "" : null,
    ...offer.text,
    "",
    ...signature,
  ]
    .filter((line): line is string => line !== null)
    .join("\n");

  return {
    kind: "results",
    subject,
    text,
    html: layoutHtml({
      greetingName,
      thanks,
      blocks: [
        `<p style="font-size:20px;font-weight:700;color:#0b422c;">${escapeHtml(scoreLine)}</p>`,
        `<p style="margin-top:6px;">${evidenceTagHtml()}</p>`,
        ...scorecardHtml(input.scorecard),
        listHtml("Combined areas worth exploring", exploring),
        evidenceFootnoteHtml(),
        `<p>${escapeHtml(RESULTS_CAVEAT)}</p>`,
        limited ? `<p>${escapeHtml(limited)}</p>` : "",
        ...offer.html,
      ],
    }),
  };
}

export function shouldAttachMultiCompanyOutline(scores: AssessmentScores): boolean {
  return shouldAttachPlanOutline(scores);
}

export { withOutlineAttachmentNote } from "@/lib/results-email";