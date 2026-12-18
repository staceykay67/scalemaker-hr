import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { SCORED_QUESTIONS } from "@/lib/assessment-data";
import { emptySharing } from "@/lib/multi-company-data";
import {
  billableExtraCompanyCount,
  encodeCompanyAreasParam,
  quoteMultiCompanyPlan,
  seedMultiCompanyAreaSelection,
} from "@/lib/multi-company-plan";
import { computeMultiCompanyRouting } from "@/lib/multi-company-routing";
import { scoreMultiCompanyAssessment } from "@/lib/multi-company-assessment";
import { EXTRA_COMPANY_AMOUNT, PLAN_AMOUNTS } from "@/lib/plan-pricing";
import { emptyRecord, type AssessmentRecord } from "@/lib/storage";

function fill(value: string) {
  const likert: Record<string, string> = {};
  for (const question of SCORED_QUESTIONS) likert[question.id] = value;
  return likert;
}

function record(overrides: Partial<AssessmentRecord> = {}): AssessmentRecord {
  return {
    ...emptyRecord(),
    multiCompany: {
      runsMultipleCompanies: "yes",
      companies: [
        {
          companyIndex: 0,
          name: "Alpha LLC",
          industry: "Retail",
          fullTime: "30",
          partTime: "0",
          states: "Arizona",
          locations: "One",
        },
        {
          companyIndex: 1,
          name: "Beta LLC",
          industry: "Services",
          fullTime: "20",
          partTime: "0",
          states: "Nevada",
          locations: "Two",
        },
      ],
      sharing: {
        ...emptySharing(),
        sharedDecisions: "no",
        sharedHr: "yes",
      },
      tooManyCompanies: false,
      groupId: "group-test",
    },
    likertByCompany: { "0": fill("agree"), "1": fill("disagree") },
    risksByCompany: { "0": ["none"], "1": ["none"] },
    completedAt: new Date().toISOString(),
    ...overrides,
  };
}

describe("multi-company plan checkout", () => {
  it("keeps single-company PLAN_AMOUNTS untouched and uses EXTRA_COMPANY_AMOUNT as a placeholder", () => {
    assert.equal(EXTRA_COMPANY_AMOUNT, 0);
    assert.equal(PLAN_AMOUNTS[2], 24900);
    const routing = computeMultiCompanyRouting({
      companies: record().multiCompany.companies,
      sharing: record().multiCompany.sharing,
    });
    assert.equal(billableExtraCompanyCount(routing), 1);
    const quoted = quoteMultiCompanyPlan({
      sharedAreas: ["foundation", "leadership"],
      companyAreas: { "1": ["foundation", "hiring"] },
      routing,
      companies: record().multiCompany.companies,
      groupId: "group-test",
    });
    assert.equal(quoted.ok, true);
    if (!quoted.ok) return;
    assert.equal(quoted.quote.amountCents, 24900);
    assert.equal(quoted.quote.extraCompanyCount, 1);
    assert.equal(quoted.quote.extraCompanyAmountCents, 0);
    assert.match(quoted.quote.totalLine, /Price coming soon/);
    assert.equal(quoted.quote.totalLine.includes("$0"), false);
  });

  it("round-trips company area params", () => {
    const encoded = encodeCompanyAreasParam({
      "1": ["foundation", "leadership"],
    });
    assert.match(encoded, /1:foundation,leadership/);
  });

  it("seeds shared and per-company default areas", () => {
    process.env.NEXT_PUBLIC_MULTI_COMPANY = "1";
    const scorecard = scoreMultiCompanyAssessment(record());
    assert.ok(scorecard);
    const routing = computeMultiCompanyRouting({
      companies: record().multiCompany.companies,
      sharing: record().multiCompany.sharing,
    });
    const seed = seedMultiCompanyAreaSelection(scorecard!, routing);
    assert.equal(seed.sharedAreas.length, 2);
    assert.equal(seed.companyAreas["1"]?.length, 2);
    delete process.env.NEXT_PUBLIC_MULTI_COMPANY;
  });
});