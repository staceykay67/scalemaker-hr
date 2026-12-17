import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { consultantGuideCompaniesPage, CHANGE_SHEET_COLUMNS } from "@/lib/plan-sample-builder";

describe("plan sample builder", () => {
  it("includes Company and Track columns on the change sheet", () => {
    assert.ok(CHANGE_SHEET_COLUMNS.includes("Company"));
    assert.ok(CHANGE_SHEET_COLUMNS.includes("Track"));
  });

  it("builds consultant guide companies overview with prep questions", () => {
    const page = consultantGuideCompaniesPage({
      routingSummary: "One plan (shared leadership)",
      companyLines: [
        {
          name: "Amphibian LLC",
          lowestAreas: "Foundation, Hiring",
          routingNote: "Main company",
          sharedVsCompany: "Shared handbook",
          flags: "ACA review",
        },
      ],
    });
    assert.match(page.lines.join("\n"), /Amphibian LLC/);
    assert.match(page.lines.join("\n"), /Check before the call/);
  });
});