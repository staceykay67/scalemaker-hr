import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  isRemainingIntakeComplete,
  mergeIntake,
  preBookIntakeReady,
  validateRemainingIntake,
} from "@/lib/consult-intake-phases";
import { sampleIntake, validatePreBookIntake } from "@/lib/consult-intake";

describe("consult intake phases", () => {
  it("validates pre-book answers without the remaining Business Profile fields", () => {
    const partial = sampleIntake({
      tools: "",
      turnover: "",
      turnoverLeavers: "",
      turnoverRoles: "",
      openRoles: "",
      hiringPlans: "",
      oneOnOneCadence: "",
      reviewCadence: "",
      owners: "",
      ownerHours: "",
    });
    assert.ok(validatePreBookIntake(partial).ok);
    assert.ok(preBookIntakeReady(partial));
  });

  it("merges pre-book answers with remaining validation", () => {
    const base = sampleIntake({
      tools: "",
      turnover: "",
      turnoverLeavers: "",
      turnoverRoles: "",
      openRoles: "",
      hiringPlans: "",
      oneOnOneCadence: "",
      reviewCadence: "",
      owners: "",
      ownerHours: "",
    });
    assert.equal(isRemainingIntakeComplete(base, { toolsOptional: true }), false);
    const remaining = validateRemainingIntake(
      {
        tools: "QuickBooks",
        turnoverLeavers: "2",
        turnoverPercent: "9.1",
        turnoverRoles: "None",
        openRoles: "None",
        hiringPlans: "One hire",
        handbook: "no",
        jobDescriptions: "no",
        oneOnOneCadence: "Monthly",
        reviewCadence: "Annual",
        owners: "Owner",
        ownerHours: "2",
      },
      base,
      { toolsOptional: false }
    );
    assert.ok(remaining.ok);
    assert.ok(isRemainingIntakeComplete(mergeIntake(base, remaining.value), { toolsOptional: false }));
  });
});