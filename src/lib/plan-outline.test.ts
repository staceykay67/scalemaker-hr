import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CATEGORIES, SCORED_QUESTIONS, type CategoryId } from "@/lib/assessment-data";
import {
  AREA_MILESTONES,
  OUTLINE_ATTACHMENT_NOTE,
  OUTLINE_PHASES,
  PLAN_OUTLINE_CTA_LABEL,
  PLAN_OUTLINE_FOOTER_LEGAL,
  formatOutlineDate,
  outlineFocusAreaNames,
  planOutlineFilename,
  planOutlineFromScores,
  planOutlinePlainText,
  preparedForName,
  shouldAttachPlanOutline,
} from "@/lib/plan-outline";
import { scoreAssessment } from "@/lib/scoring";

function fill(value: string, overrides: Record<string, string> = {}) {
  const likert: Record<string, string> = {};
  for (const question of SCORED_QUESTIONS) likert[question.id] = overrides[question.id] ?? value;
  return likert;
}

function ids(categoryId: CategoryId): string[] {
  return CATEGORIES.find((category) => category.id === categoryId)?.questionIds ?? [];
}

const JOHN_AREAS = [
  { name: "HR Foundation and Compliance", percent: 53 },
  { name: "Leadership and Accountability", percent: 53 },
  { name: "Hiring, Onboarding and Retention", percent: 67 },
  { name: "Performance and Employee Relations", percent: 80 },
  { name: "HR Systems and Internal Support", percent: 60 },
  { name: "Growth and Workforce Readiness", percent: 50 },
];

describe("plan outline data", () => {
  it("uses the same two areas the results email lists as worth exploring", () => {
    const growth = ids("growth");
    const foundation = ids("foundation");
    const scores = scoreAssessment(
      fill("agree", {
        [growth[0]]: "disagree",
        [growth[1]]: "disagree",
        [growth[2]]: "neither",
        [foundation[0]]: "disagree",
        [foundation[1]]: "neither",
        [foundation[2]]: "neither",
      }),
      []
    );
    assert.equal(scores.overallAvailable, true);
    assert.deepEqual(
      outlineFocusAreaNames(scores),
      scores.areasWorthExploring.map((area) => area.name)
    );
    assert.deepEqual(outlineFocusAreaNames(scores), [
      "Growth and Workforce Readiness",
      "HR Foundation and Compliance",
    ]);
    const plan = planOutlineFromScores({
      scores,
      firstName: "John",
      lastName: "Bytheway",
    });
    assert.ok(plan);
    assert.deepEqual(plan?.focusAreaNames, outlineFocusAreaNames(scores));
  });

  it("skips the outline when there is no overall score", () => {
    const scores = scoreAssessment(fill("unsure"), []);
    assert.equal(scores.overallAvailable, false);
    assert.equal(shouldAttachPlanOutline(scores), false);
    assert.equal(planOutlineFromScores({ scores, firstName: "Jordan" }), null);
  });

  it("names the file MM.DD.YYYY Name - Plan outline.pdf", () => {
    const date = new Date("2026-12-04T18:00:00.000Z");
    assert.equal(formatOutlineDate(date, "UTC"), "12.04.2026");
    assert.equal(
      planOutlineFilename("John Bytheway", date, "UTC"),
      "12.04.2026 John Bytheway - Plan outline.pdf"
    );
    assert.equal(planOutlineFilename("you", date, "UTC"), "12.04.2026 Plan outline.pdf");
    assert.equal(preparedForName("John", "Bytheway"), "John Bytheway");
  });

  it("covers every assessment area with Stabilize, Build, and Embed milestones", () => {
    assert.deepEqual(Object.keys(AREA_MILESTONES).sort(), CATEGORIES.map((c) => c.name).sort());
    for (const area of CATEGORIES) {
      const ms = AREA_MILESTONES[area.name];
      assert.ok(ms.Stabilize);
      assert.ok(ms.Build);
      assert.ok(ms.Embed);
    }
    assert.deepEqual(
      OUTLINE_PHASES.map((phase) => phase.days),
      ["Days 1 to 30", "Days 31 to 60", "Days 61 to 90"]
    );
    assert.deepEqual(OUTLINE_PHASES.map((phase) => phase.name), [
      "Confirm and stabilize",
      "Build",
      "Embed",
    ]);
  });

  it("keeps outline copy in plain language without pricing, free, or PEO wording", () => {
    const text = planOutlinePlainText({
      preparedFor: "John Bytheway",
      overallPercent: 60,
      tierName: "Growth Constrained",
      areas: JOHN_AREAS,
      focusAreaNames: ["Growth and Workforce Readiness", "HR Foundation and Compliance"],
      resultsUrl: "https://www.scalemakerhr.com/assessment/results?submission=test",
    });
    assert.equal(/[—–]/.test(text), false);
    assert.equal(text.includes("$"), false);
    assert.equal(/\bfree\b/i.test(text), false);
    assert.equal(/\bPEO\b/.test(text), false);
    assert.match(text, /we will build your full 90-day plan/i);
    assert.match(text, new RegExp(PLAN_OUTLINE_FOOTER_LEGAL.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    assert.match(text, new RegExp(PLAN_OUTLINE_CTA_LABEL));
    assert.match(text, /Your People & Growth Readiness Score is 60%: Growth Constrained/);
    assert.equal(text.includes(OUTLINE_ATTACHMENT_NOTE), false);
  });
});
