import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  PLAN_CREDIT_PAID,
  PLAN_CREDIT_PAY,
  PLAN_RATE_LINE,
  complianceCategoryIds,
  planLineItems,
  quotePlanAreas,
  scoredPlanOfferLead,
} from "@/lib/plan-pricing";

describe("plan pricing", () => {
  it("prices 2, 3, and 4 areas and never uses $507", () => {
    const two = quotePlanAreas(["leadership", "foundation"]);
    const three = quotePlanAreas(["systems", "foundation", "hiring"]);
    const four = quotePlanAreas("growth,performance,hiring,foundation");
    assert.equal(two.ok && three.ok && four.ok, true);
    if (!two.ok || !three.ok || !four.ok) return;

    assert.equal(two.quote.amountCents, 24900);
    assert.equal(two.quote.callMinutes, 60);
    assert.equal(two.quote.totalLine, "Your total: $249 for 2 areas, including a 60-minute walkthrough call.");
    assert.deepEqual(two.quote.areas, ["foundation", "leadership"]);

    assert.equal(three.quote.amountCents, 37800);
    assert.equal(three.quote.callMinutes, 90);
    assert.equal(three.quote.totalLine, "Your total: $378 for 3 areas, including a 90-minute walkthrough call.");
    assert.deepEqual(planLineItems(three.quote).map((item) => item.price_data.unit_amount), [24900, 12900]);

    assert.equal(four.quote.amountCents, 44900);
    assert.equal(four.quote.callMinutes, 120);
    assert.equal(four.quote.totalLine, "Your total: $449 for 4 areas, including a 120-minute walkthrough call.");
    assert.deepEqual(planLineItems(four.quote).map((item) => item.price_data.unit_amount), [44900]);
    assert.equal(JSON.stringify(planLineItems(four.quote)).includes("507"), false);
    assert.equal(planLineItems(four.quote)[0].price_data.product_data.name, "Project Plan Review");
  });

  it("rejects one area, five areas, and an unknown area", () => {
    assert.equal(quotePlanAreas(["foundation"]).ok, false);
    assert.equal(quotePlanAreas(["foundation", "leadership", "hiring", "performance", "systems"]).ok, false);
    assert.equal(quotePlanAreas(["foundation", "payroll"]).ok, false);
    const duplicate = quotePlanAreas(["foundation", "foundation"]);
    assert.equal(duplicate.ok, false);
  });

  it("states every tier in the price sentence and uses one credit line", () => {
    assert.equal(
      PLAN_RATE_LINE,
      "The plan is $249 for 2 areas, with a 60-minute walkthrough call. Three areas are $378, with a 90-minute walkthrough call. Four areas are $449, with a 120-minute walkthrough call."
    );
    assert.equal(PLAN_RATE_LINE.includes("$129"), false);
    assert.equal(PLAN_RATE_LINE.includes("$507"), false);
    assert.equal(
      PLAN_CREDIT_PAY,
      "The amount you pay is credited toward future HR services with Scalemaker HR, including Fractional HR, if you book within 30 days of your walkthrough call."
    );
    assert.equal(
      PLAN_CREDIT_PAID,
      "The amount you paid is credited toward future HR services with Scalemaker HR, including Fractional HR, if you book within 30 days of your walkthrough call."
    );
  });

  it("describes the paid plan as the full plan with step-by-step instructions", () => {
    assert.equal(
      scoredPlanOfferLead("Growth and Workforce Readiness", "HR Foundation and Compliance"),
      "If you want the full 90-day HR project plan for Growth and Workforce Readiness and HR Foundation and Compliance, with detailed step-by-step instructions for implementing it, plus a 60-minute walkthrough call, the fee is $249."
    );
    assert.equal(/[—–]/.test(scoredPlanOfferLead("Hiring, Onboarding and Retention", "Leadership and Accountability")), false);
    assert.equal(/\bfree\b/i.test(scoredPlanOfferLead("A", "B")), false);
  });

  it("maps compliance risks to a recommendation and ignores business risks", () => {
    const flagged = complianceCategoryIds(["wage", "recruiting", "conflict", "licenses"]);
    assert.equal(flagged.has("foundation"), true);
    assert.equal(flagged.has("performance"), true);
    assert.equal(flagged.has("hiring"), false);
  });
});
