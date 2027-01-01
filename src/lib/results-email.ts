import { insufficientResultsCloseParts } from "@/lib/assessment-resume-close";
import {
  PLAN_AMOUNTS,
  PLAN_CALL_MINUTES,
  PLAN_CREDIT_PAY,
  PLAN_EMAIL_LINK_LABEL,
  PLAN_OFFER_DETAIL,
  PLAN_OFFER_HEADING,
  PLAN_RATE_LINE,
  formatPlanPrice,
} from "@/lib/plan-pricing";
import {
  OUTLINE_ATTACHMENT_NOTE,
  OUTLINE_PHASES,
  planOutlineFromScores,
  shouldAttachPlanOutline,
} from "@/lib/plan-outline";
import { tryBuildPlanOutlineAttachment } from "@/lib/plan-outline-pdf";
import { sendResendEmail, type ResendAttachment } from "@/lib/resend";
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
import {
  EVIDENCE_LABELS_FOOTNOTE,
  EVIDENCE_SELF_REPORTED_LABEL,
  areaResultsListLine,
} from "@/lib/evidence-labels";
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
  return areaResultsListLine(area);
}

export const PLAN_INCLUDED_HEADING = "What would be included in your full 90-day plan";

export const PLAN_INCLUDED_ITEMS = [
  {
    label: "13-week project map",
    description:
      `A week-by-week timeline, laid out like a Gantt chart, showing when each task starts and finishes across the ${OUTLINE_PHASES[0].name}, ${OUTLINE_PHASES[1].name} and ${OUTLINE_PHASES[2].name} phases.`,
  },
  {
    label: "Step-by-step task instructions",
    description:
      "Every task is broken into plain-language steps your team can follow without guesswork.",
  },
  {
    label: "Task owners",
    description:
      "Each task is assigned to a real role in your company, such as your Operations Manager or office lead.",
  },
  {
    label: "Time estimates",
    description:
      "Roughly how many hours each task takes, so you can plan around the work you already have.",
  },
  {
    label: "Resources for each task",
    description:
      "What each step needs to get done: people and time, tools or access, and any budget.",
  },
  {
    label: "Role sheets",
    description:
      "One page per role listing only that person's tasks, so everyone knows exactly what's theirs.",
  },
  {
    label: "Checklists",
    description:
      "Printable checklists to track progress and confirm each phase is finished.",
  },
  {
    label: "Task list you can import",
    description:
      "A spreadsheet of every task, ready for your project tool or calendar.",
  },
  {
    label: "Consultant walkthrough",
    description:
      "A live call where we go through the plan together and adjust it to fit your business.",
  },
] as const;

const ADD_AREAS_LINE = "You can add a third or fourth area on your results page before you pay.";
const REFUND_LINE =
  "Full refund or reschedule up to 24 hours before your call. No refunds once your plan has been delivered.";

export function scoredPlanOfferLead(areaNameA: string, areaNameB: string): string {
  const callMinutes = PLAN_CALL_MINUTES[2];
  const fee = formatPlanPrice(PLAN_AMOUNTS[2]);
  return `If you want the full 90-day HR project plan for ${areaNameA} and ${areaNameB}, with detailed step-by-step instructions for implementing it, plus a ${callMinutes}-minute walkthrough call, the fee is ${fee}.`;
}

function planIncludedTextLines(): string[] {
  return [
    PLAN_INCLUDED_HEADING,
    ...PLAN_INCLUDED_ITEMS.map((item) => `- ${item.label}: ${item.description}`),
  ];
}

function planIncludedHtml(): string {
  const rows = PLAN_INCLUDED_ITEMS.map(
    (item) => `<li><strong>${escapeHtml(item.label)}:</strong> ${escapeHtml(item.description)}</li>`
  ).join("");
  return `<p style="font-weight:700;color:#0b422c;">${escapeHtml(PLAN_INCLUDED_HEADING)}</p><ul>${rows}</ul>`;
}

export function scoredPlanOfferText(areaNameA: string, areaNameB: string, url: string): string[] {
  return [
    PLAN_OFFER_HEADING,
    "",
    scoredPlanOfferLead(areaNameA, areaNameB),
    "",
    ...planIncludedTextLines(),
    "",
    ADD_AREAS_LINE,
    "",
    PLAN_RATE_LINE,
    "",
    PLAN_OFFER_DETAIL,
    "",
    PLAN_CREDIT_PAY,
    "",
    REFUND_LINE,
    "",
    `${PLAN_EMAIL_LINK_LABEL}:`,
    url,
  ];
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
    text: scoredPlanOfferText(first.name, second.name, url),
    html: [
      `<p style="font-weight:700;color:#0b422c;">${escapeHtml(PLAN_OFFER_HEADING)}</p>`,
      `<p>${escapeHtml(lead)}</p>`,
      planIncludedHtml(),
      `<p>${escapeHtml(ADD_AREAS_LINE)}</p>`,
      `<p>${escapeHtml(PLAN_RATE_LINE)}</p>`,
      `<p>${escapeHtml(PLAN_OFFER_DETAIL)}</p>`,
      `<p>${escapeHtml(PLAN_CREDIT_PAY)}</p>`,
      `<p>${escapeHtml(REFUND_LINE)}</p>`,
      `<p><a href="${escapeHtml(url)}" style="display:inline-block;background:#0b422c;color:#ffffff;text-decoration:none;padding:12px 18px;border-radius:8px;font-family:Arial,sans-serif;font-weight:700;">${escapeHtml(PLAN_EMAIL_LINK_LABEL)}</a></p>`,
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
          ...areasResultsBlock(areas),
          limited ? `<p>${escapeHtml(limited)}</p>` : "",
          clarify.length ? listHtml(clarify[0], clarify.slice(1).map((line) => line.replace(/^- /, ""))) : "",
          ...offer.html,
        ],
      }),
    };
  }

  const band = resultCopy(scores.tier);
  const scoreLine = `Your People & Growth Readiness Score is ${scores.displayPercent}%: ${band.name}`;
  const subject = scoreLine;
  const text = [
    `Hello ${greetingName},`,
    "",
    thanks,
    "",
    scoreLine,
    EVIDENCE_SELF_REPORTED_LABEL,
    "",
    "Areas worth exploring:",
    ...exploring.map((line) => `- ${line}`),
    "",
    "Results in six key areas:",
    ...areas.map((line) => `- ${line}`),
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
        listHtml("Areas worth exploring", exploring),
        ...areasResultsBlock(areas),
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

function evidenceTagHtml(): string {
  return `<span style="display:inline-block;font-family:Montserrat,Arial,sans-serif;font-size:11px;font-weight:600;color:#0b422c;background:#e0e4db;border-radius:4px;padding:2px 6px;">${escapeHtml(EVIDENCE_SELF_REPORTED_LABEL)}</span>`;
}

function evidenceFootnoteHtml(): string {
  return `<p style="font-size:11px;line-height:1.5;color:#4a5c52;margin-top:8px;">${escapeHtml(EVIDENCE_LABELS_FOOTNOTE)}</p>`;
}

function listHtml(title: string, items: string[]): string {
  if (!items.length) return "";
  const rows = items.map((item) => `<li>${escapeHtml(item)}</li>`).join("");
  return `<p style="font-weight:700;color:#0b422c;">${escapeHtml(title)}</p><ul>${rows}</ul>`;
}

function areasResultsBlock(areas: string[]): string[] {
  return [listHtml("Results in six key areas", areas), evidenceFootnoteHtml()];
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

export type OutlineEmailContext = {
  scores: AssessmentScores;
  firstName?: string;
  lastName?: string;
  origin?: string;
  assessmentId?: string;
  now?: Date;
  focusAreaNames?: string[];
};

export function withOutlineAttachmentNote(email: ProspectEmail): ProspectEmail {
  if (email.kind !== "results") return email;
  if (email.text.includes(OUTLINE_ATTACHMENT_NOTE)) return email;
  const heading = PLAN_OFFER_HEADING;
  const text = email.text.includes(heading)
    ? email.text.replace(heading, `${OUTLINE_ATTACHMENT_NOTE}\n\n${heading}`)
    : `${email.text}\n\n${OUTLINE_ATTACHMENT_NOTE}\n`;
  const headingHtml = `<p style="font-weight:700;color:#0b422c;">${escapeHtml(heading)}</p>`;
  const noteHtml = `<p><strong>${escapeHtml(OUTLINE_ATTACHMENT_NOTE)}</strong></p>`;
  const html = email.html.includes(headingHtml)
    ? email.html.replace(headingHtml, `${noteHtml}\n${headingHtml}`)
    : email.html;
  return { ...email, text, html };
}

export async function deliverProspectEmail(
  email: ProspectEmail,
  to: string,
  fetchImpl: typeof fetch = fetch,
  outline?: OutlineEmailContext,
  buildOutlineAttachment: typeof tryBuildPlanOutlineAttachment = tryBuildPlanOutlineAttachment
): Promise<{ ok: boolean; status: number; error?: string; skipped?: "missing-key" }> {
  let message = email;
  let attachments: ResendAttachment[] | undefined;
  if (outline && shouldAttachPlanOutline(outline.scores)) {
    const plan = planOutlineFromScores(outline);
    if (plan) {
      try {
        const attachment = await buildOutlineAttachment(plan);
        if (attachment) {
          attachments = [attachment];
          message = withOutlineAttachmentNote(email);
        }
      } catch (error) {
        const detail = error instanceof Error ? error.message : String(error);
        console.error(
          `Plan outline PDF failed; sending results email without attachment. ${detail}`
        );
      }
    }
  }

  const result = await sendResendEmail(
    {
      from: RESULTS_FROM,
      to: [to],
      replyTo: RESULTS_REPLY_TO,
      subject: message.subject,
      html: message.html,
      text: message.text,
      attachments,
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
