import {
  INSUFFICIENT_RESULTS_CLOSE,
  PLAN_EMAIL_LINK_LABEL,
  PLAN_OFFER_HEADING,
  scoredPlanOfferText,
} from "@/lib/plan-pricing";
import { sendResendEmail } from "@/lib/resend";
import {
  DONT_KNOW_LABEL,
  INSUFFICIENT_OVERALL_MESSAGE,
  RESULTS_CAVEAT,
  compareAreasWeakestToStrongest,
  limitedInformationNote,
  resultCopy,
  scoreAssessment,
  type AssessmentScores,
} from "@/lib/scoring";
import { CONTACT_EMAIL, CREDENTIALS_LINE } from "@/lib/site-contact";

export const RESULTS_UNAVAILABLE =
  "These results aren't available. They may have expired. Open your results page and try again.";

export const RESULTS_FROM = "Scalemaker HR <results@scalemakerhr.com>";
export const RESULTS_REPLY_TO = CONTACT_EMAIL;
export const RESULTS_SITE = "https://scalemakerhr.com";

export type ProspectEmail = {
  subject: string;
  text: string;
  html: string;
  kind: "results" | "insufficient";
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function areaLine(area: AssessmentScores["categories"][number]): string {
  if (!area.enough || area.displayPercent === null) {
    return `${area.name}: Not enough information`;
  }
  const note = area.note ? ` (${area.note})` : "";
  return `${area.name}: ${area.displayPercent}%${note}`;
}

function resultsOfferUrl(origin: string | undefined, assessmentId?: string): string {
  const base = (origin?.trim() || "http://127.0.0.1:43127").replace(/\/$/, "");
  const url = new URL("/assessment/results", base);
  if (assessmentId?.trim()) url.searchParams.set("submission", assessmentId.trim());
  return url.toString();
}

function planOfferParts(input: {
  scores: AssessmentScores;
  assessmentId?: string;
  origin?: string;
}): { text: string[]; html: string[] } {
  if (!input.scores.overallAvailable || input.scores.areasWorthExploring.length < 2) {
    return {
      text: [INSUFFICIENT_RESULTS_CLOSE],
      html: [`<p>${escapeHtml(INSUFFICIENT_RESULTS_CLOSE)}</p>`],
    };
  }
  const [first, second] = input.scores.areasWorthExploring;
  const url = resultsOfferUrl(input.origin, input.assessmentId);
  const text = scoredPlanOfferText(first.name, second.name, url);
  return {
    text,
    html: [
      `<p style="font-weight:700;color:#0b422c;">${escapeHtml(PLAN_OFFER_HEADING)}</p>`,
      ...text
        .filter((line) => line && line !== PLAN_OFFER_HEADING)
        .map((line) =>
          line === url
            ? `<p><a href="${escapeHtml(url)}" style="display:inline-block;background:#0b422c;color:#ffffff;text-decoration:none;padding:12px 18px;border-radius:8px;font-family:Arial,sans-serif;font-weight:700;">${escapeHtml(PLAN_EMAIL_LINK_LABEL)}</a></p>`
            : `<p>${escapeHtml(line)}</p>`
        ),
    ],
  };
}

export function renderProspectResultsEmail(input: {
  firstName?: string;
  lastName?: string;
  email?: string;
  assessmentId?: string;
  origin?: string;
  scores: AssessmentScores;
}): ProspectEmail {
  const scores = input.scores;
  const greetingName = input.firstName?.trim() || "there";
  const thanks = `Thank you for completing the People & Growth Readiness Assessment.`;
  const areas = [...scores.categories].sort(compareAreasWeakestToStrongest).map(areaLine);
  const offer = planOfferParts({
    scores,
    assessmentId: input.assessmentId,
    origin: input.origin,
  });
  const gaps = scores.categories
    .filter((area) => !area.enough)
    .map((area) => `${area.name} (${area.scoredCount} of 3 statements scored)`);
  const exploring = scores.areasWorthExploring.map(areaLine);
  const limited = scores.limitedInformation
    ? limitedInformationNote(scores.dontKnowCount, scores.scoredCount)
    : null;
  const clarify =
    scores.dontKnowCount > 0
      ? [
          scores.dontKnowCount === 1
            ? `You marked 1 statement as ${DONT_KNOW_LABEL}. That is a useful topic to clarify:`
            : `You marked ${scores.dontKnowCount} statements as ${DONT_KNOW_LABEL}. Those are useful topics to clarify:`,
          ...scores.dontKnowStatements.map((item) => `- ${item.text}`),
        ]
      : [];

  const signature = [
    CREDENTIALS_LINE,
    "Founder, Scalemaker HR",
    CONTACT_EMAIL,
    RESULTS_SITE,
  ];

  if (!scores.overallAvailable || scores.displayPercent === null || !scores.tier) {
    const subject = "Your People & Growth assessment";
    const explanation = [
      INSUFFICIENT_OVERALL_MESSAGE,
      `Scored statements: ${scores.scoredCount} of 18.`,
      gaps.length ? "Areas that need more information:" : "Coverage is still short of 14 scored statements.",
      ...gaps.map((gap) => `- ${gap}`),
    ];
    const text = [
      `Hello ${greetingName},`,
      "",
      thanks,
      "",
      ...explanation,
      "",
      "Results in six key areas:",
      ...areas.map((line) => `- ${line}`),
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
          listHtml("Results in six key areas", areas),
          limited ? `<p>${escapeHtml(limited)}</p>` : "",
          clarify.length ? listHtml(clarify[0], clarify.slice(1).map((line) => line.replace(/^- /, ""))) : "",
          ...offer.html,
        ],
      }),
    };
  }

  const band = resultCopy(scores.tier);
  const scoreLine = `Your People & Growth Readiness Score is ${scores.displayPercent}% — ${band.name}`;
  const subject = scoreLine;
  const text = [
    `Hello ${greetingName},`,
    "",
    thanks,
    "",
    scoreLine,
    "",
    "Areas worth exploring:",
    ...exploring.map((line) => `- ${line}`),
    "",
    "Results in six key areas:",
    ...areas.map((line) => `- ${line}`),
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
        listHtml("Areas worth exploring", exploring),
        listHtml("Results in six key areas", areas),
        `<p>${escapeHtml(RESULTS_CAVEAT)}</p>`,
        limited ? `<p>${escapeHtml(limited)}</p>` : "",
        clarify.length
          ? listHtml(
              clarify[0],
              clarify.slice(1).map((line) => line.replace(/^- /, ""))
            )
          : "",
        ...offer.html,
      ],
    }),
  };
}

function listHtml(title: string, items: string[]): string {
  if (!items.length) return "";
  const rows = items.map((item) => `<li>${escapeHtml(item)}</li>`).join("");
  return `<p style="font-weight:700;color:#0b422c;">${escapeHtml(title)}</p><ul>${rows}</ul>`;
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

export function prospectEmailForLead(input: {
  firstName?: string;
  lastName?: string;
  email?: string;
  assessmentId?: string;
  origin?: string;
  likert: Record<string, string | undefined>;
  risks: string[];
}): ProspectEmail {
  return renderProspectResultsEmail({
    firstName: input.firstName,
    lastName: input.lastName,
    email: input.email,
    assessmentId: input.assessmentId,
    origin: input.origin,
    scores: scoreAssessment(input.likert, input.risks),
  });
}

export async function deliverProspectEmail(
  email: ProspectEmail,
  to: string,
  fetchImpl: typeof fetch = fetch
): Promise<{ ok: boolean; status: number; error?: string; skipped?: "missing-key" }> {
  const result = await sendResendEmail(
    {
      from: RESULTS_FROM,
      to: [to],
      replyTo: RESULTS_REPLY_TO,
      subject: email.subject,
      html: email.html,
      text: email.text,
    },
    fetchImpl
  );
  if (result.skipped) {
    console.info("Prospect results email skipped: RESEND_API_KEY is not set.");
    return {
      ...result,
      error: "We couldn't email your results just now. Please try again in a moment.",
    };
  }
  if (result.ok) return { ok: true, status: result.status };
  console.info(`Prospect results email failed with status ${result.status}.`);
  return {
    ok: false,
    status: result.status,
    error: result.error || "We couldn't email your results just now. Please try again.",
  };
}
