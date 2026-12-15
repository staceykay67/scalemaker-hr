import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { sampleIntake } from "@/lib/consult-intake";
import {
  DEFAULT_PLAN_DRAFT_MODEL,
  logPlanDraft,
  planDraftConfigured,
  planDraftModel,
  planDraftPrompt,
  preparePlanDraft,
} from "@/lib/plan-draft";

const OIDC_CONTEXT = Symbol.for("@vercel/request-context");

function setOidcHeader(token: string | null) {
  const holder = globalThis as unknown as Record<symbol, { get?: () => { headers?: Record<string, string> } } | undefined>;
  if (!token) {
    delete holder[OIDC_CONTEXT];
    return;
  }
  holder[OIDC_CONTEXT] = { get: () => ({ headers: { "x-vercel-oidc-token": token } }) };
}

describe("plan draft", () => {
  it("defaults to the cheap gateway model when AI_GATEWAY_MODEL is unset", () => {
    const previous = process.env.AI_GATEWAY_MODEL;
    const key = process.env.AI_GATEWAY_API_KEY;
    const oidc = process.env.VERCEL_OIDC_TOKEN;
    delete process.env.AI_GATEWAY_MODEL;
    delete process.env.AI_GATEWAY_API_KEY;
    process.env.VERCEL_OIDC_TOKEN = "oidc-test";
    try {
      assert.equal(DEFAULT_PLAN_DRAFT_MODEL, "openai/gpt-5-mini");
      assert.equal(planDraftModel(), "openai/gpt-5-mini");
      assert.equal(planDraftConfigured(), true);
      delete process.env.VERCEL_OIDC_TOKEN;
      setOidcHeader("header-token-value");
      assert.equal(planDraftConfigured(), true);
      setOidcHeader(null);
      assert.equal(planDraftConfigured(), false);
    } finally {
      if (previous === undefined) delete process.env.AI_GATEWAY_MODEL;
      else process.env.AI_GATEWAY_MODEL = previous;
      if (key === undefined) delete process.env.AI_GATEWAY_API_KEY;
      else process.env.AI_GATEWAY_API_KEY = key;
      if (oidc === undefined) delete process.env.VERCEL_OIDC_TOKEN;
      else process.env.VERCEL_OIDC_TOKEN = oidc;
      setOidcHeader(null);
    }
  });

  it("logs a redacted skip when the draft is not configured", async () => {
    const previous = process.env.AI_GATEWAY_API_KEY;
    const oidc = process.env.VERCEL_OIDC_TOKEN;
    delete process.env.AI_GATEWAY_API_KEY;
    delete process.env.VERCEL_OIDC_TOKEN;
    setOidcHeader(null);
    const logged: string[] = [];
    const original = console.info;
    console.info = ((message: unknown) => {
      logged.push(String(message));
    }) as typeof console.info;
    try {
      const result = await preparePlanDraft({
        answers: sampleIntake({ website: "" }),
        areaNames: ["Hiring, Onboarding and Retention"],
        scoresText: "",
      });
      assert.equal(result.draft, null);
      assert.match(logged.join("\n"), /Plan draft skipped\. .*not configured/);
      logPlanDraft("skipped", "Bearer secret-token eyJabcdefgh.abcdefghij.abcdefghij");
      const line = logged.at(-1) ?? "";
      assert.match(line, /\[redacted\]/);
      assert.equal(line.includes("secret-token"), false);
      assert.equal(line.includes("eyJabcdefgh"), false);
    } finally {
      console.info = original;
      if (previous === undefined) delete process.env.AI_GATEWAY_API_KEY;
      else process.env.AI_GATEWAY_API_KEY = previous;
      if (oidc === undefined) delete process.env.VERCEL_OIDC_TOKEN;
      else process.env.VERCEL_OIDC_TOKEN = oidc;
      setOidcHeader(null);
    }
  });

  it("does not refetch a blocked private site and still writes a draft", async () => {
    let calls = 0;
    const prompts: string[] = [];
    const result = await preparePlanDraft({
      answers: sampleIntake({ website: "http://127.0.0.1" }),
      areaNames: ["HR Foundation and Compliance"],
      scoresText: "Foundation: 40%",
      generate: async (prompt) => {
        prompts.push(prompt);
        return "Week 1: review compliance checklist.";
      },
      readPage: async () => {
        calls += 1;
        return { ok: false, reason: "That website address is not public." };
      },
    });
    assert.match(result.draft ?? "", /compliance checklist/);
    assert.match(result.note, /written for Stacey/);
    assert.match(prompts[0] ?? "", /Website could not be read: That website address is not public\./);
    assert.equal(calls, 1);
  });

  it("does not fetch when the client checked no website", async () => {
    let calls = 0;
    const result = await preparePlanDraft({
      answers: sampleIntake({ website: "https://midgetwidget.com/", noWebsite: true }),
      areaNames: ["Hiring, Onboarding and Retention"],
      scoresText: "Hiring: 42%",
      generate: async () => "Week 1: use intake only.",
      readPage: async () => {
        calls += 1;
        return { ok: false, reason: "should not run" };
      },
    });
    assert.match(result.draft ?? "", /intake only/);
    assert.equal(calls, 0);
    assert.equal(result.unreadableWebsite, null);
  });

  it("writes a draft when the company website cannot be found", async () => {
    const prompts: string[] = [];
    const result = await preparePlanDraft({
      answers: sampleIntake({ website: "https://midgetwidget.com/" }),
      areaNames: ["Hiring, Onboarding and Retention"],
      scoresText: "Hiring: 42%",
      generate: async (prompt) => {
        prompts.push(prompt);
        return "Week 1: confirm hiring priorities without homepage copy.";
      },
      readPage: async () => ({
        ok: false,
        reason: "The company website could not be found.",
      }),
    });
    assert.match(result.draft ?? "", /without homepage copy/);
    assert.match(
      prompts[0] ?? "",
      /Website could not be read: The company website could not be found\./
    );
  });

  it("keeps a draft when generation works and notes a model failure", async () => {
    const prompts: string[] = [];
    const ready = await preparePlanDraft({
      answers: sampleIntake({ website: "" }),
      areaNames: ["Hiring, Onboarding and Retention", "Leadership and Accountability"],
      scoresText: "Hiring: 42%",
      generate: async (prompt) => {
        prompts.push(prompt);
        return "Week 1: write the handbook outline.";
      },
    });
    assert.match(ready.draft ?? "", /handbook outline/);
    assert.match(prompts[0], /Hiring, Onboarding and Retention/);
    assert.equal(prompts[0].toLowerCase().includes("email the client"), true);
    assert.match(planDraftPrompt({
      intakeText: "Legal name: Jordan",
      areaNames: ["Hiring, Onboarding and Retention"],
      scoresText: "",
      homepageText: "",
    }), /Do not address the client/);

    const failed = await preparePlanDraft({
      answers: sampleIntake({ website: "" }),
      areaNames: [],
      scoresText: "",
      generate: async () => {
        throw new Error("gateway down");
      },
    });
    assert.equal(failed.draft, null);
    assert.match(failed.note, /did not respond/);
  });
});