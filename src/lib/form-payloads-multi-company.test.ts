import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildAssessmentFormspreePayload } from "@/lib/form-payloads";
import { emptySharing } from "@/lib/multi-company-data";

const contact = {
  firstName: "Stacey",
  lastName: "Kay",
  businessName: "Scalemaker HR",
  email: "staceykay@scalemakerhr.com",
  phone: "",
  issue: "",
  schedule: "yes",
};

const baselinePayload = buildAssessmentFormspreePayload({
  contact,
  likert: { q7: "agree", q8: "agree" },
  risks: ["none"],
  completedAt: "2026-12-11T12:00:00.000Z",
});

describe("assessment formspree payload regression", () => {
  it("keeps single-company payload fields when multi-company data is absent", () => {
    const again = buildAssessmentFormspreePayload({
      contact,
      likert: { q7: "agree", q8: "agree" },
      risks: ["none"],
      completedAt: "2026-12-11T12:00:00.000Z",
    });
    assert.deepEqual(Object.keys(again).sort(), Object.keys(baselinePayload).sort());
    assert.equal(again.message, baselinePayload.message);
    assert.equal(again.groupId, undefined);
  });

  it("adds group and routing fields for multi-company leads", () => {
    const payload = buildAssessmentFormspreePayload({
      contact,
      likert: { q7: "agree" },
      multiCompany: {
        runsMultipleCompanies: "yes",
        companies: [
          {
            companyIndex: 0,
            name: "Alpha LLC",
            industry: "Retail",
            fullTime: "20",
            partTime: "0",
            states: "Arizona",
            locations: "One",
          },
        ],
        sharing: { ...emptySharing(), sharedDecisions: "yes", sharedHr: "yes" },
        tooManyCompanies: false,
        groupId: "group-test-123",
      },
      multiCompanyRouting: {
        planCount: 1,
        mainCompanyIndex: 0,
        foldInCompanyIndexes: [],
        someAnswersFlag: false,
        reason: "One plan",
        scopingCallOnly: false,
      },
    });
    assert.equal(payload.groupId, "group-test-123");
    assert.equal(payload.companyCount, "1");
    assert.match(payload.companyNames, /Alpha LLC/);
    assert.equal(payload.multiCompanyPlanCount, "1");
  });
});