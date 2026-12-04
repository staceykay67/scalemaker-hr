import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { sampleIntake } from "@/lib/consult-intake";
import { planDraftPrompt, preparePlanDraft } from "@/lib/plan-draft";

describe("plan draft", () => {
  it("does not fetch a private site and still returns a failure note", async () => {
    let calls = 0;
    const result = await preparePlanDraft({
      answers: sampleIntake({ website: "http://127.0.0.1" }),
      areaNames: ["HR Foundation and Compliance"],
      scoresText: "Foundation: 40%",
      generate: async () => "should not run",
      readPage: async () => {
        calls += 1;
        return { ok: false, reason: "That website address is not public." };
      },
    });
    assert.equal(result.draft, null);
    assert.match(result.note, /not generated/);
    assert.equal(calls, 1);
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