import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  emptyMultiCompanyIntakePack,
  flattenMultiCompanyIntakeToLegacy,
  multiCompanyIntakeSummary,
  resolvePerCompanyBlocks,
  validateMultiCompanyIntake,
} from "@/lib/multi-company-intake";
import { emptySharing } from "@/lib/multi-company-data";

const companies = [
  {
    companyIndex: 0,
    name: "Amphibian LLC",
    industry: "Retail",
    fullTime: "40",
    partTime: "5",
    states: "Arizona",
    locations: "3",
  },
  {
    companyIndex: 1,
    name: "Amphibian Holdings",
    industry: "Services",
    fullTime: "12",
    partTime: "0",
    states: "Nevada",
    locations: "1",
  },
];

describe("multi-company intake", () => {
  it("resolves Same as shortcuts for per-company blocks", () => {
    const pack = emptyMultiCompanyIntakePack(companies);
    pack.perCompany["1"] = {
      ...pack.perCompany["1"]!,
      sameAsCompanyIndex: 0,
    };
    pack.perCompany["0"]!.industry = "Specialty retail";
    const resolved = resolvePerCompanyBlocks(pack, companies);
    assert.equal(resolved["1"]?.industry, "Specialty retail");
    assert.equal(resolved["1"]?.legalName, "Amphibian Holdings");
  });

  it("validates shared and per-company fields", () => {
    const pack = emptyMultiCompanyIntakePack(companies);
    pack.leadershipTeam = "Owner and COO share decisions";
    pack.whoOwnsHrToday = "Owner";
    pack.callAvailability = "Weekday mornings";
    pack.ninetyDayWin = "Written 90-day plan we can run";
    pack.hrPeople = [{ name: "COO", hoursPerWeek: "6", companyIndexes: [0, 1] }];
    for (const company of companies) {
      const key = String(company.companyIndex);
      const block = pack.perCompany[key]!;
      pack.perCompany[key] = {
        ...block,
        turnoverLeavers: "2",
        turnoverRoles: "Leads",
        openRoles: "None",
        hiringPlans: "Add one coordinator",
        statesLocations: "AZ",
        headcountFullTime: company.fullTime,
        headcountPartTime: company.partTime,
        headcountSeasonal: "0",
        headcountContractors: "0",
        oneOnOneCadence: "Monthly",
        reviewCadence: "Annual",
      };
    }
    pack.perCompany["0"]!.employeeRelationsMatter = "no";
    pack.perCompany["1"]!.employeeRelationsMatter = "no";

    const result = validateMultiCompanyIntake(pack, companies, 0, { toolsOptional: true });
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.legacy.multiCompanyPack?.version, 1);
    assert.match(multiCompanyIntakeSummary(pack, companies), /Amphibian LLC/);
  });

  it("flattens to legacy intake using the main company", () => {
    const pack = emptyMultiCompanyIntakePack(companies);
    pack.ninetyDayWin = "Win";
    pack.whoOwnsHrToday = "Owner";
    const legacy = flattenMultiCompanyIntakeToLegacy(pack, companies, 0);
    assert.equal(legacy.legalName, "Amphibian LLC");
    assert.equal(legacy.industry, companies[0]!.industry);
    void emptySharing;
  });
});