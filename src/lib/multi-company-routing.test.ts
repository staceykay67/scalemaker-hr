import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  emptyCompany,
  emptySharing,
  type AssessmentCompany,
  type MultiCompanySharing,
} from "@/lib/multi-company-data";
import {
  computeMultiCompanyRouting,
  pickMainCompanyIndex,
} from "@/lib/multi-company-routing";

function company(
  partial: Partial<AssessmentCompany> & Pick<AssessmentCompany, "companyIndex" | "name">
): AssessmentCompany {
  return { ...emptyCompany(partial.companyIndex), ...partial };
}

function sharing(overrides: Partial<MultiCompanySharing> = {}): MultiCompanySharing {
  return { ...emptySharing(), ...overrides };
}

describe("computeMultiCompanyRouting", () => {
  it("routes 80+5 to one plan with the smaller company folded in", () => {
    const result = computeMultiCompanyRouting({
      companies: [
        company({ companyIndex: 0, name: "Maytag Services", fullTime: "80", partTime: "0", industry: "Construction or trades", states: "Arizona" }),
        company({ companyIndex: 1, name: "Maytag LLC", fullTime: "3", partTime: "2", industry: "Construction or trades", states: "Arizona" }),
      ],
      sharing: sharing({
        sharedDecisions: "yes",
        sharedHr: "yes",
        handbookByCompany: { "0": "yes", "1": "yes" },
        payrollByCompany: { "0": "yes", "1": "yes" },
      }),
    });
    assert.equal(result.planCount, 1);
    assert.equal(result.mainCompanyIndex, 0);
    assert.deepEqual(result.foldInCompanyIndexes, [1]);
    assert.equal(result.someAnswersFlag, false);
    assert.equal(result.scopingCallOnly, false);
  });

  it("keeps two similar LLCs on one plan", () => {
    const base = {
      industry: "Restaurants or hospitality",
      states: "Texas",
      fullTime: "30",
      partTime: "10",
    };
    const result = computeMultiCompanyRouting({
      companies: [
        company({ companyIndex: 0, name: "North LLC", ...base }),
        company({ companyIndex: 1, name: "South LLC", ...base }),
      ],
      sharing: sharing({
        sharedDecisions: "yes",
        sharedHr: "yes",
        handbookByCompany: { "0": "yes", "1": "yes" },
        payrollByCompany: { "0": "yes", "1": "yes" },
      }),
    });
    assert.equal(result.planCount, 1);
    assert.equal(result.scopingCallOnly, false);
  });

  it("uses two plans for very different companies", () => {
    const result = computeMultiCompanyRouting({
      companies: [
        company({
          companyIndex: 0,
          name: "Clinic",
          industry: "Healthcare",
          states: "California",
          fullTime: "40",
          partTime: "0",
        }),
        company({
          companyIndex: 1,
          name: "Warehouse",
          industry: "Manufacturing or distribution",
          states: "Nevada",
          fullTime: "25",
          partTime: "0",
        }),
      ],
      sharing: sharing({
        sharedDecisions: "yes",
        sharedHr: "yes",
        handbookByCompany: { "0": "no", "1": "no" },
        payrollByCompany: { "0": "no", "1": "no" },
      }),
    });
    assert.equal(result.planCount, 2);
    assert.match(result.reason, /two or more/i);
  });

  it("flags Some answers for the consultant while staying on one plan", () => {
    const result = computeMultiCompanyRouting({
      companies: [
        company({ companyIndex: 0, name: "Alpha", fullTime: "20", industry: "Retail", states: "Arizona" }),
        company({ companyIndex: 1, name: "Beta", fullTime: "18", industry: "Retail", states: "Arizona" }),
      ],
      sharing: sharing({
        sharedDecisions: "some",
        sharedDecisionsCompanyIndexes: [0, 1],
        sharedHr: "yes",
        handbookByCompany: { "0": "yes", "1": "yes" },
        payrollByCompany: { "0": "yes", "1": "yes" },
      }),
    });
    assert.equal(result.planCount, 1);
    assert.equal(result.someAnswersFlag, true);
  });

  it("breaks ties toward the first listed company", () => {
    const companies = [
      company({ companyIndex: 0, name: "First", fullTime: "25", partTime: "5" }),
      company({ companyIndex: 1, name: "Second", fullTime: "20", partTime: "10" }),
    ];
    assert.equal(pickMainCompanyIndex(companies), 0);
  });

  it("sends five or more companies to a scoping call only", () => {
    const result = computeMultiCompanyRouting({
      companies: Array.from({ length: 5 }, (_, index) =>
        company({ companyIndex: index, name: `Co ${index}`, fullTime: "10" })
      ),
      sharing: sharing(),
      tooManyCompanies: true,
    });
    assert.equal(result.scopingCallOnly, true);
    assert.match(result.reason, /scoping call/i);
  });
});