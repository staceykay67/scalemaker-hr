import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CATEGORIES, SCORED_QUESTIONS } from "@/lib/assessment-data";
import {
  claimResultsEmail,
  finishResultsEmail,
  resetResultsEmailGuard,
} from "@/lib/results-email-guard";
import {
  PLAN_INCLUDED_HEADING,
  PLAN_INCLUDED_ITEMS,
  deliverProspectEmail,
  renderProspectResultsEmail,
  scoredPlanOfferLead,
  scoredPlanOfferText,
  withOutlineAttachmentNote,
} from "@/lib/results-email";
import { OUTLINE_ATTACHMENT_NOTE } from "@/lib/plan-outline";
import { PLAN_EMAIL_LINK_LABEL, PLAN_OFFER_HEADING } from "@/lib/plan-pricing";
import { RESULTS_CAVEAT, scoreAssessment } from "@/lib/scoring";
import { CONTACT_EMAIL } from "@/lib/site-contact";

function fill(value: string, overrides: Record<string, string> = {}) {
  const likert: Record<string, string> = {};
  for (const question of SCORED_QUESTIONS) likert[question.id] = overrides[question.id] ?? value;
  return likert;
}

describe("prospect results email", () => {
  it("renders the scored email from the same score the page shows", () => {
    const scores = scoreAssessment(fill("agree", { q9: "unsure" }), []);
    const email = renderProspectResultsEmail({ firstName: "Jordan", scores });
    assert.equal(email.kind, "results");
    assert.match(email.text, /Your People & Growth Readiness Score is 80%: Scale Ready/);
    assert.match(email.text, /Areas worth exploring:/);
    assert.match(email.text, /based on 2 of 3 statements/);
    assert.match(email.text, new RegExp(RESULTS_CAVEAT.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    assert.match(email.text, /Don't know \/ not enough information/);
    assert.match(email.html, /80%: Scale Ready/);
    assert.match(
      email.text,
      /If you want the full 90-day HR project plan for HR Foundation and Compliance and Leadership and Accountability, with detailed step-by-step instructions for implementing it, plus a 60-minute walkthrough call, the fee is \$249\./
    );
    const offerAt = email.text.indexOf(
      "If you want the full 90-day HR project plan for HR Foundation and Compliance and Leadership and Accountability"
    );
    const includedAt = email.text.indexOf(PLAN_INCLUDED_HEADING);
    const addAreasAt = email.text.indexOf("You can add a third or fourth area");
    assert.ok(offerAt >= 0 && includedAt > offerAt && addAreasAt > includedAt);
    for (const item of PLAN_INCLUDED_ITEMS) {
      assert.match(email.text, new RegExp(`- ${item.label}: ${item.description.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`));
      assert.match(
        email.html,
        new RegExp(
          `<li><strong>${item.label}:</strong> ${item.description.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}</li>`
        )
      );
    }
    assert.match(
      email.html,
      new RegExp(
        `<p style="font-weight:700;color:#0b422c;">${PLAN_INCLUDED_HEADING}</p><ul>`
      )
    );
    assert.match(email.text, /Three areas are \$378, with a 90-minute walkthrough call\./);
    assert.match(email.text, /The plan is \$249 for 2 areas, with a 60-minute walkthrough call\. Three areas are \$378, with a 90-minute walkthrough call\. Four areas are \$449, with a 120-minute walkthrough call\./);
    assert.match(email.text, /The amount you pay is credited toward future HR services with Scalemaker HR, including Fractional HR, if you book within 30 days of your walkthrough call\./);
    assert.equal(email.text.includes("Each additional area is $129"), false);
    assert.match(email.text, new RegExp(PLAN_EMAIL_LINK_LABEL.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    assert.equal(email.text.includes("$507"), false);
    assert.equal(email.text.includes("calendar.app.google"), false);
    assert.equal(email.text.toLowerCase().includes("complimentary"), false);
    assert.equal(email.text.includes("calendar.app.google"), false);
    assert.match(email.text, new RegExp(CONTACT_EMAIL));
    assert.match(email.text, /https:\/\/scalemakerhr\.com/);
    assert.equal(email.text.includes("Scoring version"), false);
  });

  it("uses the full-plan offer sentence for John Bytheway's two areas", () => {
    assert.equal(
      scoredPlanOfferLead("Growth and Workforce Readiness", "HR Foundation and Compliance"),
      "If you want the full 90-day HR project plan for Growth and Workforce Readiness and HR Foundation and Compliance, with detailed step-by-step instructions for implementing it, plus a 60-minute walkthrough call, the fee is $249."
    );
    assert.equal(/[—–]/.test(scoredPlanOfferLead("Growth and Workforce Readiness", "HR Foundation and Compliance")), false);
  });

  it("renders John Bytheway's offer block with the included-plan list", () => {
    const lines = scoredPlanOfferText(
      "Growth and Workforce Readiness",
      "HR Foundation and Compliance",
      "https://scalemakerhr.com/assessment/results"
    );
    const start = lines.indexOf(
      "If you want the full 90-day HR project plan for Growth and Workforce Readiness and HR Foundation and Compliance, with detailed step-by-step instructions for implementing it, plus a 60-minute walkthrough call, the fee is $249."
    );
    const end = lines.indexOf("You can add a third or fourth area on your results page before you pay.");
    assert.ok(start >= 0 && end > start);
    const block = lines.slice(start, end).join("\n").trimEnd();
    assert.equal(
      block,
      [
        "If you want the full 90-day HR project plan for Growth and Workforce Readiness and HR Foundation and Compliance, with detailed step-by-step instructions for implementing it, plus a 60-minute walkthrough call, the fee is $249.",
        "",
        PLAN_INCLUDED_HEADING,
        "- 13-week project map: A week-by-week timeline, laid out like a Gantt chart, showing when each task starts and finishes across the Confirm and stabilize, Build and Embed phases.",
        "- Step-by-step task instructions: Every task is broken into plain-language steps your team can follow without guesswork.",
        "- Task owners: Each task is assigned to a real role in your company, such as your Operations Manager or office lead.",
        "- Time estimates: Roughly how many hours each task takes, so you can plan around the work you already have.",
        "- Resources for each task: What each step needs to get done: people and time, tools or access, and any budget.",
        "- Role sheets: One page per role listing only that person's tasks, so everyone knows exactly what's theirs.",
        "- Checklists: Printable checklists to track progress and confirm each phase is finished.",
        "- Task list you can import: A spreadsheet of every task, ready for your project tool or calendar.",
        "- Consultant walkthrough: A live call where we go through the plan together and adjust it to fit your business.",
      ].join("\n")
    );
    assert.equal(/[—–]/.test(block), false);
  });

  it("renders the insufficient email with gaps and without a band or ranked areas", () => {
    process.env.BOOK_VERIFICATION_SECRET = "results-email-resume-test";
    const scores = scoreAssessment(
      fill("agree", { q7: "unsure", q8: "unsure", q9: "agree" }),
      []
    );
    assert.equal(scores.overallAvailable, false);
    const email = renderProspectResultsEmail({
      firstName: "Jordan",
      scores,
      assessmentId: "sub-insufficient-email",
      origin: "https://scalemakerhr.com",
    });
    assert.equal(email.kind, "insufficient");
    assert.match(email.text, /isn't enough information for an overall score/);
    assert.match(email.text, /HR Foundation and Compliance \(1 of 3 statements scored\)/);
    assert.equal(email.text.includes("Areas worth exploring"), false);
    assert.equal(email.text.includes("Scale Ready"), false);
    assert.equal(/[—–]/.test(email.text), false);
    assert.match(email.text, /When you have a moment, you can go back and answer more of the statements/);
    assert.match(email.text, /Update your answers:/);
    assert.match(email.html, /Update your answers/);
    assert.match(email.html, /assessment\?resume=/);
    assert.match(email.text, /call \(707\) 722-5347/);
    assert.equal(email.text.includes("$249"), false);
    assert.equal(email.text.includes("$378"), false);
    assert.equal(email.text.includes(PLAN_INCLUDED_HEADING), false);
    assert.equal(email.html.includes(PLAN_INCLUDED_HEADING), false);
    assert.equal(email.text.includes("calendar.app.google"), false);
    assert.equal(email.text.toLowerCase().includes("complimentary"), false);
    assert.match(email.html, /Not enough information/);
  });

  it("lists the six areas from weakest to strongest", () => {
    const hiring = CATEGORIES.find((category) => category.id === "hiring");
    const foundation = CATEGORIES.find((category) => category.id === "foundation");
    const overrides: Record<string, string> = {};
    for (const id of foundation?.questionIds ?? []) overrides[id] = "strongly_agree";
    for (const id of hiring?.questionIds ?? []) overrides[id] = "strongly_disagree";
    const email = renderProspectResultsEmail({
      firstName: "Jordan",
      scores: scoreAssessment(fill("agree", overrides), []),
    });
    const section = email.text.split("Results in six key areas:")[1]?.split("A 90-day HR project plan")[0] ?? "";
    const hiringAt = section.indexOf("Hiring, Onboarding and Retention");
    const foundationAt = section.indexOf("HR Foundation and Compliance");
    assert.ok(hiringAt >= 0 && foundationAt >= 0);
    assert.ok(hiringAt < foundationAt);
  });

  it("skips delivery and logs when RESEND_API_KEY is missing", async () => {
    const previous = process.env.RESEND_API_KEY;
    delete process.env.RESEND_API_KEY;
    const notes: string[] = [];
    const original = console.info;
    console.info = (message?: unknown) => {
      notes.push(String(message));
    };
    const email = renderProspectResultsEmail({
      scores: scoreAssessment(fill("agree"), []),
    });
    const result = await deliverProspectEmail(email, "jordan@example.com", async () => {
      throw new Error("fetch should not run");
    });
    console.info = original;
    if (previous === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = previous;
    assert.equal(result.ok, false);
    assert.equal(result.skipped, "missing-key");
    assert.match(notes.join("\n"), /RESEND_API_KEY is not set/);
  });

  it("places the outline note next to the plan offer", () => {
    const email = renderProspectResultsEmail({
      firstName: "Jordan",
      scores: scoreAssessment(fill("agree"), []),
    });
    assert.equal(email.text.includes(OUTLINE_ATTACHMENT_NOTE), false);
    const withNote = withOutlineAttachmentNote(email);
    const idxNote = withNote.text.indexOf(OUTLINE_ATTACHMENT_NOTE);
    const idxOffer = withNote.text.indexOf(PLAN_OFFER_HEADING);
    assert.ok(idxNote >= 0 && idxOffer > idxNote);
    assert.equal(withNote.text.includes(OUTLINE_ATTACHMENT_NOTE), true);
    assert.match(
      withNote.html,
      /<p><strong>Attached is a short outline of your 90-day plan\.<\/strong><\/p>/
    );
    assert.equal(withNote.html.includes(`<p>${OUTLINE_ATTACHMENT_NOTE}</p>`), false);
    const headingHtml = `<p style="font-weight:700;color:#0b422c;">${PLAN_OFFER_HEADING}</p>`;
    const noteHtml = `<p><strong>${OUTLINE_ATTACHMENT_NOTE}</strong></p>`;
    assert.ok(withNote.html.indexOf(noteHtml) < withNote.html.indexOf(headingHtml));
    assert.ok(withNote.html.indexOf(headingHtml) < withNote.html.indexOf(PLAN_INCLUDED_HEADING));
    assert.match(withNote.text, new RegExp(`${PLAN_INCLUDED_HEADING}\\n- 13-week project map:`));
  });

  it("attaches the outline PDF on a scored results email", async () => {
    const previous = process.env.RESEND_API_KEY;
    process.env.RESEND_API_KEY = "test-key";
    const sent: Array<Record<string, unknown>> = [];
    const scores = scoreAssessment(fill("agree"), []);
    const email = renderProspectResultsEmail({ firstName: "Jordan", lastName: "Lee", scores });
    const result = await deliverProspectEmail(
      email,
      "jordan@example.com",
      async (_url, init) => {
        sent.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
        return new Response("{}", { status: 200 });
      },
      {
        scores,
        firstName: "Jordan",
        lastName: "Lee",
        origin: "https://www.scalemakerhr.com",
        assessmentId: "sub-outline",
        now: new Date("2026-12-09T18:00:00.000Z"),
      }
    );
    if (previous === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = previous;
    assert.equal(result.ok, true);
    assert.equal(sent.length, 1);
    assert.match(String(sent[0].text), /Attached is a short outline of your 90-day plan/);
    assert.match(
      String(sent[0].html),
      /<p><strong>Attached is a short outline of your 90-day plan\.<\/strong><\/p>/
    );
    const attachments = sent[0].attachments as Array<{ filename: string; content: string; content_type: string }>;
    assert.equal(attachments.length, 1);
    assert.equal(attachments[0].filename, "12.09.2026 Jordan Lee - Plan outline.pdf");
    assert.equal(attachments[0].content_type, "application/pdf");
    assert.equal(Buffer.from(attachments[0].content, "base64").subarray(0, 5).toString(), "%PDF-");
  });

  it("sends the results email without an attachment when PDF generation fails", async () => {
    const previous = process.env.RESEND_API_KEY;
    process.env.RESEND_API_KEY = "test-key";
    const notes: string[] = [];
    const original = console.error;
    console.error = (message?: unknown) => {
      notes.push(String(message));
    };
    const sent: Array<Record<string, unknown>> = [];
    const scores = scoreAssessment(fill("agree"), []);
    const email = renderProspectResultsEmail({ firstName: "Jordan", scores });
    const result = await deliverProspectEmail(
      email,
      "jordan@example.com",
      async (_url, init) => {
        sent.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
        return new Response("{}", { status: 200 });
      },
      { scores, firstName: "Jordan" },
      async () => {
        throw new Error("renderer exploded");
      }
    );
    console.error = original;
    if (previous === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = previous;
    assert.equal(result.ok, true);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].attachments, undefined);
    assert.equal(String(sent[0].text).includes(OUTLINE_ATTACHMENT_NOTE), false);
    assert.equal(String(sent[0].html).includes("Attached is a short outline"), false);
    assert.match(
      String(sent[0].text),
      /If you want the full 90-day HR project plan for HR Foundation and Compliance and Leadership and Accountability, with detailed step-by-step instructions for implementing it, plus a 60-minute walkthrough call, the fee is \$249\./
    );
    assert.match(String(sent[0].text), new RegExp(PLAN_INCLUDED_HEADING));
    assert.match(String(sent[0].html), new RegExp(PLAN_INCLUDED_HEADING));
    assert.match(String(sent[0].html), /<li><strong>Consultant walkthrough:<\/strong>/);
    assert.match(notes.join("\n"), /Plan outline PDF failed/);
    assert.match(notes.join("\n"), /renderer exploded/);
  });

  it("does not attach an outline when the overall score is missing", async () => {
    const previous = process.env.RESEND_API_KEY;
    process.env.RESEND_API_KEY = "test-key";
    const sent: Array<Record<string, unknown>> = [];
    const scores = scoreAssessment(fill("unsure"), []);
    const email = renderProspectResultsEmail({ firstName: "Jordan", scores });
    const result = await deliverProspectEmail(
      email,
      "jordan@example.com",
      async (_url, init) => {
        sent.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
        return new Response("{}", { status: 200 });
      },
      { scores, firstName: "Jordan" },
      async () => {
        throw new Error("outline builder should not run");
      }
    );
    if (previous === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = previous;
    assert.equal(email.kind, "insufficient");
    assert.equal(result.ok, true);
    assert.equal(sent[0].attachments, undefined);
    assert.equal(String(sent[0].text).includes(OUTLINE_ATTACHMENT_NOTE), false);
  });
});

describe("results email idempotency", () => {
  const redisKeys = [
    "KV_REST_API_URL",
    "KV_REST_API_TOKEN",
    "UPSTASH_REDIS_REST_URL",
    "UPSTASH_REDIS_REST_TOKEN",
  ] as const;
  const savedRedis: Partial<Record<(typeof redisKeys)[number], string | undefined>> = {};

  it("sends once per submission and allows one failed retry", async () => {
    for (const key of redisKeys) {
      savedRedis[key] = process.env[key];
      delete process.env[key];
    }
    resetResultsEmailGuard();
    try {
    await runMemoryIdempotency();
    } finally {
      for (const key of redisKeys) {
        if (savedRedis[key] === undefined) delete process.env[key];
        else process.env[key] = savedRedis[key];
      }
    }
  });
});

async function runMemoryIdempotency() {
    const first = await claimResultsEmail("sub-retry");
    assert.equal(first.action, "send");
    const busy = await claimResultsEmail("sub-retry");
    assert.equal(busy.action, "in-flight");
    const failed = await finishResultsEmail("sub-retry", "failed");
    assert.equal(failed.attempts, 1);

    const retry = await claimResultsEmail("sub-retry");
    assert.equal(retry.action, "send");
    const secondFail = await finishResultsEmail("sub-retry", "failed");
    assert.equal(secondFail.attempts, 2);
    const blocked = await claimResultsEmail("sub-retry");
    assert.equal(blocked.action, "exhausted");

    resetResultsEmailGuard();
    const send = await claimResultsEmail("sub-once");
    assert.equal(send.action, "send");
    await finishResultsEmail("sub-once", "sent");
    const replay = await claimResultsEmail("sub-once");
    assert.equal(replay.action, "already-sent");
}
