import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { sampleIntake } from "@/lib/consult-intake";
import { consultIntakeMessage, scoresTextForConsult, systemsTextForConsult } from "@/lib/consult-notify";
import { emptySystemsAnswers } from "@/lib/systems-data";
import { resetResultsRecordForTests, saveResultsRecord } from "@/lib/results-record";

const REDIS_KEYS = ["KV_REST_API_URL", "KV_REST_API_TOKEN", "UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN"] as const;

function likert(value: string): Record<string, string> {
  const answers: Record<string, string> = {};
  for (let number = 7; number <= 24; number += 1) answers[`q${number}`] = value;
  return answers;
}

afterEach(() => {
  for (const key of REDIS_KEYS) delete process.env[key];
  resetResultsRecordForTests();
});

describe("Business Profile notification", () => {
  it("includes category scores from the stored record ahead of the request body", async () => {
    for (const key of REDIS_KEYS) delete process.env[key];
    await saveResultsRecord({
      submissionId: "assessment-scores",
      likert: likert("strongly_agree"),
      risks: [],
      firstName: "Jordan",
      lastName: "Lee",
      email: "jordan@example.com",
      savedAt: "2026-12-04T00:00:00.000Z",
    });

    const scoresText = await scoresTextForConsult("assessment-scores", {
      likert: likert("strongly_disagree"),
      risks: [],
    });
    const message = consultIntakeMessage({
      assessmentId: "assessment-scores",
      email: "jordan@example.com",
      stripeSessionId: "cs_test_local",
      answers: sampleIntake(),
      scoresText,
      draftNote: "A plan draft was emailed to Stacey only.",
    });

    const scores = message.text.split("Category scores:")[1]?.split("\n\n")[0] ?? "";
    assert.match(scores, /HR Foundation and Compliance: 100%/);
    assert.equal(scores.includes("20%"), false);
    assert.match(message.text, /Headcount: 18 full-time/);
  });

  it("uses the request likert when no results record is stored", async () => {
    for (const key of REDIS_KEYS) delete process.env[key];
    const scoresText = await scoresTextForConsult("assessment-body-only", {
      likert: likert("strongly_disagree"),
      risks: [],
    });
    assert.match(scoresText, /HR Foundation and Compliance: 20%/);
    assert.equal(scoresText.includes("100%"), false);
  });

  it("says scores were not available when neither store nor request has answers", () => {
    const message = consultIntakeMessage({
      assessmentId: "assessment-scores",
      email: "jordan@example.com",
      stripeSessionId: null,
      answers: sampleIntake({ website: "" }),
    });
    assert.match(message.text, /Category scores:\nScores were not available\./);
    assert.match(message.text, /What matters most:\nNo priorities were saved with the results\./);
    assert.match(message.text, /No HR tools map was submitted\./);
  });

  it("includes the Systems Score and mapped tools from the stored record", async () => {
    for (const key of REDIS_KEYS) delete process.env[key];
    const systems = emptySystemsAnswers();
    systems.tools.hris = ["BambooHR"];
    systems.tools.payroll = ["Included with HRIS/HCM"];
    systems.monthlySpend = "Under $250";
    systems.adminWho = "Office or operations manager";
    systems.backup = "Yes";
    systems.frustrations = ["Hard to use"];
    systems.hirePlaces = "1";
    systems.sharing = "Yes, mostly";
    systems.i9 = "In an HR or payroll system";
    await saveResultsRecord({
      submissionId: "assessment-systems",
      likert: likert("agree"),
      risks: [],
      firstName: "Jordan",
      lastName: "Lee",
      email: "jordan@example.com",
      savedAt: "2026-12-04T00:00:00.000Z",
      systems,
    });
    const systemsText = await systemsTextForConsult("assessment-systems");
    const message = consultIntakeMessage({
      assessmentId: "assessment-systems",
      email: "jordan@example.com",
      stripeSessionId: "cs_test_local",
      answers: sampleIntake({ tools: "" }),
      scoresText: "HR Foundation and Compliance: 80%",
      systemsText,
    });
    assert.match(message.text, /Systems Score: \d+: /);
    assert.match(message.text, /Weak spots:/);
    assert.match(message.text, /Do you use an HRIS\/HCM\?: BambooHR/);
    assert.match(message.text, /Payroll: Included with HRIS\/HCM/);
    assert.equal(await systemsTextForConsult("missing-map"), "No HR tools map was submitted.");
  });
});
