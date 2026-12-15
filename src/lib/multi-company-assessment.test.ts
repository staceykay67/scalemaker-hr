import assert from "node:assert/strict";
import { describe, it, before, after } from "node:test";
import { SCORED_QUESTIONS } from "@/lib/assessment-data";
import { emptySharing } from "@/lib/multi-company-data";
import {
  BIG_GAP_NOTE,
  BIG_GAP_POINTS,
  scoreMultiCompanyAssessment,
} from "@/lib/multi-company-assessment";
import { emptyRecord, type AssessmentRecord } from "@/lib/storage";

const previousMulti = process.env.NEXT_PUBLIC_MULTI_COMPANY;

before(() => {
  process.env.NEXT_PUBLIC_MULTI_COMPANY = "1";
});

after(() => {
  if (previousMulti === undefined) delete process.env.NEXT_PUBLIC_MULTI_COMPANY;
  else process.env.NEXT_PUBLIC_MULTI_COMPANY = previousMulti;
});

function fillLikert(value: string): Record<string, string> {
  const likert: Record<string, string> = {};
  for (const question of SCORED_QUESTIONS) {
    likert[question.id] = value;
  }
  return likert as Record<string, (typeof likert)[string]>;
}

function multiRecord(
  likertByCompany: Record<string, Record<string, string>>
): AssessmentRecord {
  return {
    ...emptyRecord(),
    multiCompany: {
      runsMultipleCompanies: "yes",
      companies: [
        {
          companyIndex: 0,
          name: "Alpha LLC",
          industry: "Retail",
          fullTime: "40",
          partTime: "0",
          states: "Arizona",
          locations: "One",
        },
        {
          companyIndex: 1,
          name: "Beta LLC",
          industry: "Retail",
          fullTime: "10",
          partTime: "0",
          states: "Arizona",
          locations: "One",
        },
      ],
      sharing: { ...emptySharing(), sharedDecisions: "yes", sharedHr: "yes" },
      tooManyCompanies: false,
      groupId: "test-group",
    },
    likertByCompany: likertByCompany as AssessmentRecord["likertByCompany"],
    risksByCompany: {
      "0": ["none"],
      "1": ["none"],
    },
    completedAt: new Date().toISOString(),
  };
}

describe("multi-company assessment scoring", () => {
  it("weights combined scores by headcount", () => {
    const record = multiRecord({
      "0": fillLikert("strongly_agree"),
      "1": fillLikert("strongly_disagree"),
    });
    const scorecard = scoreMultiCompanyAssessment(record);
    assert.ok(scorecard);
    assert.equal(scorecard.companies[0]?.scores.displayPercent, 100);
    assert.equal(scorecard.companies[1]?.scores.displayPercent, 20);
    assert.ok(scorecard.combined.overallDisplayPercent !== null);
    assert.equal(scorecard.combined.overallDisplayPercent, 84);
  });

  it("marks two lowest areas per company", () => {
    const strong = fillLikert("strongly_agree");
    const weak = { ...fillLikert("strongly_agree") };
    weak.q1 = "strongly_disagree";
    weak.q2 = "strongly_disagree";
    weak.q3 = "disagree";
    const record = multiRecord({ "0": strong, "1": weak });
    const scorecard = scoreMultiCompanyAssessment(record);
    assert.ok(scorecard);
    const beta = scorecard.companies.find((column) => column.name === "Beta LLC");
    assert.ok(beta);
    assert.equal(beta.lowestAreaIds.length, 2);
    assert.ok(beta.lowestAreaIds.includes("foundation"));
  });

  it("surfaces a big-gap note when companies differ by 15+ points in an area", () => {
    const alpha = fillLikert("strongly_agree");
    const beta = fillLikert("strongly_disagree");
    const record = multiRecord({ "0": alpha, "1": beta });
    const scorecard = scoreMultiCompanyAssessment(record);
    assert.ok(scorecard);
    const withGap = scorecard.combined.categories.filter((category) => category.bigGap);
    assert.ok(withGap.length > 0);
    assert.equal(withGap[0]?.bigGapNote, BIG_GAP_NOTE);
    const spread =
      Math.max(...scorecard.companies.map((column) => column.scores.displayPercent ?? 0)) -
      Math.min(...scorecard.companies.map((column) => column.scores.displayPercent ?? 0));
    assert.ok(spread >= BIG_GAP_POINTS);
  });

  it("returns null when multi-company path is inactive", () => {
    process.env.NEXT_PUBLIC_MULTI_COMPANY = "0";
    const record = multiRecord({ "0": fillLikert("agree") });
    assert.equal(scoreMultiCompanyAssessment(record), null);
    process.env.NEXT_PUBLIC_MULTI_COMPANY = "1";
  });
});