import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { sampleIntake } from "@/lib/consult-intake";
import {
  calculateTurnoverPercent,
  formatTurnoverPercentLine,
  isLegacyTurnoverAnswer,
  resolveSingleCompanyTurnoverHeadcount,
  turnoverSummaryLine,
  validateTurnoverFields,
  weightedCombinedTurnoverPercent,
} from "@/lib/turnover-intake";

describe("turnover intake", () => {
  it("calculates percent with one decimal and guards zero headcount", () => {
    assert.equal(calculateTurnoverPercent(4, 22), 18.2);
    assert.equal(calculateTurnoverPercent(1, 3), 33.3);
    assert.equal(calculateTurnoverPercent(5, 0), null);
    assert.equal(formatTurnoverPercentLine(37.5), "About 37.5% turnover");
  });

  it("detects legacy free-text turnover answers", () => {
    assert.equal(isLegacyTurnoverAnswer("About 15%", ""), true);
    assert.equal(isLegacyTurnoverAnswer("18", ""), false);
    assert.equal(isLegacyTurnoverAnswer("", "4"), false);
  });

  it("resolves headcount from intake, then employee band midpoint", () => {
    const fromIntake = resolveSingleCompanyTurnoverHeadcount(
      { headcountFullTime: "18", headcountPartTime: "4", sizeFromAssessment: "" },
      { profile: { employees: "50 to 99" } }
    );
    assert.equal(fromIntake?.source, "intake");
    assert.equal(fromIntake?.fullTime, "18");

    const fromBand = resolveSingleCompanyTurnoverHeadcount(
      { headcountFullTime: "", headcountPartTime: "", sizeFromAssessment: "10 to 24" },
      null
    );
    assert.equal(fromBand?.source, "employee_band");
    assert.equal(fromBand?.fullTime, "17");
    assert.equal(headcountTotal(fromBand), 17);
  });

  it("validates a single-company leaver count and derives percent", () => {
    const result = validateTurnoverFields(
      { turnoverLeavers: "9", headcountFullTime: "18", headcountPartTime: "0" },
      sampleIntake()
    );
    assert.equal(result.fieldErrors.turnoverLeavers, undefined);
    assert.equal(result.turnoverLeavers, "9");
    assert.equal(result.turnoverPercent, "50.0");
  });

  it("keeps legacy turnover text when no leaver count is provided", () => {
    const result = validateTurnoverFields({ turnover: "Low overall" }, sampleIntake({ turnoverLeavers: "" }));
    assert.equal(result.turnover, "Low overall");
    assert.equal(result.turnoverLeavers, "");
  });

  it("validates per-company counts and a weighted combined percent", () => {
    const companies = [
      { companyIndex: 0, name: "Alpha", fullTime: "20", partTime: "0" },
      { companyIndex: 1, name: "Beta", fullTime: "10", partTime: "0" },
    ];
    const result = validateTurnoverFields(
      { turnoverLeaversByCompany: { "0": "2", "1": "1" } },
      sampleIntake(),
      { multiCompanyCompanies: companies }
    );
    assert.deepEqual(result.turnoverLeaversByCompany, { "0": "2", "1": "1" });
    assert.equal(result.turnoverPercentByCompany["0"], "10.0");
    assert.equal(result.turnoverPercentByCompany["1"], "10.0");
    assert.equal(result.turnoverPercentCombined, "10.0");
    assert.equal(weightedCombinedTurnoverPercent(companies, { "0": "3", "1": "0" }), "10.0");
  });

  it("summarizes count and percent for intake email text", () => {
    const intake = sampleIntake({
      turnover: "",
      turnoverLeavers: "4",
      turnoverPercent: "18.2",
    });
    assert.match(turnoverSummaryLine(intake), /4 left \(About 18\.2% turnover\)/);
    assert.match(intakeSummaryStyle(intake), /4 left/);
  });
});

function intakeSummaryStyle(intake: ReturnType<typeof sampleIntake>) {
  return turnoverSummaryLine(intake);
}

function headcountTotal(
  resolved: { fullTime: string; partTime: string } | null | undefined
): number {
  if (!resolved) return 0;
  return (Number(resolved.fullTime) || 0) + (Number(resolved.partTime) || 0);
}