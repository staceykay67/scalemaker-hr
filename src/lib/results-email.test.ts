import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CATEGORIES, SCORED_QUESTIONS } from "@/lib/assessment-data";
import {
  claimResultsEmail,
  finishResultsEmail,
  resetResultsEmailGuard,
} from "@/lib/results-email-guard";
import { deliverProspectEmail, renderProspectResultsEmail } from "@/lib/results-email";
import { CONSULT_BUTTON_LABEL, CONSULT_PRICE_LABEL } from "@/lib/consult-copy";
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
    assert.match(email.text, /Your People & Growth Readiness Score is 80% — Scale Ready/);
    assert.match(email.text, /Areas worth exploring:/);
    assert.match(email.text, /based on 2 of 3 statements/);
    assert.match(email.text, new RegExp(RESULTS_CAVEAT.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    assert.match(email.text, /Don't know \/ not enough information/);
    assert.match(email.html, /80% — Scale Ready/);
    assert.match(email.text, /Your two biggest gaps are HR Foundation and Compliance and Leadership and Accountability\./);
    assert.match(email.text, new RegExp(CONSULT_PRICE_LABEL.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    assert.match(email.text, new RegExp(CONSULT_BUTTON_LABEL.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    assert.match(email.html, /\$249/);
    assert.equal(email.text.toLowerCase().includes("complimentary"), false);
    assert.equal(email.text.includes("calendar.app.google"), false);
    assert.match(email.text, new RegExp(CONTACT_EMAIL));
    assert.match(email.text, /https:\/\/scalemakerhr\.com/);
    assert.equal(email.text.includes("Scoring version"), false);
  });

  it("renders the insufficient email with gaps and without a band or ranked areas", () => {
    const scores = scoreAssessment(
      fill("agree", { q7: "unsure", q8: "unsure", q9: "agree" }),
      []
    );
    assert.equal(scores.overallAvailable, false);
    const email = renderProspectResultsEmail({ firstName: "Jordan", scores });
    assert.equal(email.kind, "insufficient");
    assert.match(email.text, /isn't enough information for an overall score/);
    assert.match(email.text, /HR Foundation and Compliance \(1 of 3 statements scored\)/);
    assert.equal(email.text.includes("Areas worth exploring"), false);
    assert.equal(email.text.includes("Scale Ready"), false);
    assert.equal(email.text.includes("% —"), false);
    assert.match(email.text, /\$249/);
    assert.match(email.text, /A 90-day plan for the areas that need attention\./);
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
    const section = email.text.split("Results in six key areas:")[1]?.split("Your two biggest gaps")[0] ?? "";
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
