import assert from "node:assert/strict";
import { describe, it, before, after } from "node:test";
import { SCORED_QUESTIONS } from "@/lib/assessment-data";
import { emptySharing } from "@/lib/multi-company-data";
import { renderMultiCompanyProspectResultsEmail } from "@/lib/multi-company-results-email";
import { computeMultiCompanyRouting } from "@/lib/multi-company-routing";
import { scoreMultiCompanyAssessment } from "@/lib/multi-company-assessment";
import { MULTI_COMPANY_TWO_PLAN_NOTE } from "@/lib/multi-company-plan";
import { emptyRecord, type AssessmentRecord } from "@/lib/storage";
import { combinedScoresForMultiEmail } from "@/lib/multi-company-results-email-delivery";

const previousMulti = process.env.NEXT_PUBLIC_MULTI_COMPANY;

before(() => {
  process.env.NEXT_PUBLIC_MULTI_COMPANY = "1";
});

after(() => {
  if (previousMulti === undefined) delete process.env.NEXT_PUBLIC_MULTI_COMPANY;
  else process.env.NEXT_PUBLIC_MULTI_COMPANY = previousMulti;
});

function fill(value: string) {
  const likert: Record<string, string> = {};
  for (const question of SCORED_QUESTIONS) likert[question.id] = value;
  return likert;
}

function record(): AssessmentRecord {
  return {
    ...emptyRecord(),
    multiCompany: {
      runsMultipleCompanies: "yes",
      companies: [
        {
          companyIndex: 0,
          name: "Amphibian LLC",
          industry: "Retail",
          fullTime: "25",
          partTime: "0",
          states: "Arizona",
          locations: "One",
        },
        {
          companyIndex: 1,
          name: "Amphibian Holdings",
          industry: "Services",
          fullTime: "12",
          partTime: "0",
          states: "Nevada",
          locations: "Two",
        },
      ],
      sharing: { ...emptySharing(), sharedDecisions: "no", sharedHr: "yes" },
      tooManyCompanies: false,
      groupId: "group-email",
    },
    likertByCompany: { "0": fill("agree"), "1": fill("disagree") },
    risksByCompany: { "0": ["none"], "1": ["none"] },
    completedAt: new Date().toISOString(),
  };
}

describe("multi-company results email", () => {
  it("includes scorecard sections and a two-plan note when routing requires it", () => {
    const rec = record();
    const scorecard = scoreMultiCompanyAssessment(rec);
    assert.ok(scorecard);
    const routing = computeMultiCompanyRouting({
      companies: rec.multiCompany.companies,
      sharing: rec.multiCompany.sharing,
    });
    const combined = combinedScoresForMultiEmail(rec, scorecard);
    const email = renderMultiCompanyProspectResultsEmail({
      firstName: "Jordan",
      scorecard,
      routing,
      combinedScores: combined,
    });
    assert.match(email.text, /Scorecard by company/);
    assert.match(email.text, /Amphibian LLC/);
    assert.match(email.text, /Combined/);
    assert.match(email.text, new RegExp(MULTI_COMPANY_TWO_PLAN_NOTE.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    assert.match(email.text, /\$249/);
  });
});