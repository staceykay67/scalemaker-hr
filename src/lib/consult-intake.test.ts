import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  intakeSummary,
  prefillIntakeFromProfile,
  sampleIntake,
  validateIntake,
} from "@/lib/consult-intake";

describe("consult intake validation", () => {
  it("accepts a complete intake and keeps the employee-relations answer to yes or no", () => {
    const result = validateIntake(sampleIntake());
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.value.employeeRelationsMatter, "no");
    assert.equal("employeeRelationsDetails" in result.value, false);
    assert.match(intakeSummary(result.value), /Roles that turn over most: Field leads and drivers/);
    assert.match(intakeSummary(result.value), /12-month turnover: 4 left \(About 18\.2% turnover\)/);
  });

  it("summarizes legacy turnover answers unchanged", () => {
    const result = validateIntake(
      sampleIntake({
        turnover: "About 20% voluntary",
        turnoverLeavers: "",
        turnoverPercent: "",
      })
    );
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.match(intakeSummary(result.value), /12-month turnover: About 20% voluntary/);
  });

  it("requires a leaver count for new intakes", () => {
    const result = validateIntake(sampleIntake({ turnoverLeavers: "", turnover: "", turnoverPercent: "" }));
    assert.equal(result.ok, false);
    if (!result.ok) assert.match(result.fields.turnoverLeavers ?? "", /whole number/);
  });

  it("prefills size, locations, and states from the assessment", () => {
    const prefill = prefillIntakeFromProfile(
      {
        employees: "10 to 24",
        locations: "Two",
        states: "Arizona and Nevada",
        hrOwner: "Owner or founder",
      },
      { firstName: "Jordan", lastName: "Lee" }
    );
    assert.equal(prefill.sizeFromAssessment, "10 to 24");
    assert.equal(prefill.statesLocations, "Arizona and Nevada; Two locations");
    assert.equal(prefill.hrWho, "Owner or founder");
    assert.equal(prefill.legalName, "Jordan Lee");
  });

  it("rejects a missing legal name, a non-numeric headcount, and a handbook without an update", () => {
    const missing = validateIntake(sampleIntake({ legalName: " " }));
    assert.equal(missing.ok, false);
    if (!missing.ok) assert.match(missing.fields.legalName ?? "", /legal name/);

    const headcount = validateIntake(sampleIntake({ headcountFullTime: "about 12" }));
    assert.equal(headcount.ok, false);
    if (!headcount.ok) assert.match(headcount.fields.headcountFullTime ?? "", /whole number/);

    const handbook = validateIntake(sampleIntake({ handbookUpdated: "" }));
    assert.equal(handbook.ok, false);
    if (!handbook.ok) assert.match(handbook.fields.handbookUpdated ?? "", /last updated/);
  });

  it("rejects anything other than yes or no for a current employee-relations matter", () => {
    const result = validateIntake(sampleIntake({ employeeRelationsMatter: "maybe" as "yes" }));
    assert.equal(result.ok, false);
    if (!result.ok) assert.match(result.fields.employeeRelationsMatter ?? "", /yes or no only/);
  });

  it("rejects sensitive personal-data fields", () => {
    const result = validateIntake({ ...sampleIntake(), ssn: "123-45-6789", employeeName: "Pat" });
    assert.equal(result.ok, false);
    if (!result.ok) assert.match(result.error, /Social Security numbers/);
  });

  it("does not require the tools question when the tools map was already submitted", () => {
    const skipped = validateIntake(sampleIntake({ tools: "" }));
    assert.equal(skipped.ok, false);
    const mapped = validateIntake(sampleIntake({ tools: "" }), { toolsOptional: true });
    assert.equal(mapped.ok, true);
    if (!mapped.ok) return;
    assert.match(intakeSummary(mapped.value), /answered on the HR tools map/);
  });

  it("allows an empty budget and an empty optional note", () => {
    const result = validateIntake(sampleIntake({ budgetRange: "", anythingElse: "" }));
    assert.equal(result.ok, true);
  });

  it("accepts a skipped handbook last-updated answer and summarizes it clearly", () => {
    const result = validateIntake(
      sampleIntake({ handbook: "yes", handbookUpdated: "Skipped" })
    );
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.value.handbookUpdated, "Skipped");
    assert.match(intakeSummary(result.value), /Handbook: Yes \(last updated: Skipped\)/);
  });

  it("accepts a skipped job-descriptions follow-up and summarizes it clearly", () => {
    const result = validateIntake(
      sampleIntake({
        jobDescriptions: "yes",
        jobDescriptionsCurrent: "skipped",
      })
    );
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.value.jobDescriptionsCurrent, "Skipped");
    assert.match(intakeSummary(result.value), /Job descriptions: Yes \(current: Skipped\)/);
  });
});
