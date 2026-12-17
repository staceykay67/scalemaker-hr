import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { sampleIntake } from "@/lib/consult-intake";
import { emptySharing } from "@/lib/multi-company-data";
import { buildPlanDraftTrackContext, combinedHeadcountFlags } from "@/lib/plan-draft-tracks";
import { ganttLaneGroupsFromTracks, changeSheetRowsFromTracks } from "@/lib/plan-sample-builder";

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

describe("plan draft tracks", () => {
  it("adds combined-headcount flags with counsel language", () => {
    const sharing = {
      ...emptySharing(),
      sharedDecisions: "yes" as const,
      sharedHr: "yes" as const,
      ownershipByCompany: { "0": "Owner 60% / spouse 40%" },
    };
    const flags = combinedHeadcountFlags({ companies, sharing });
    assert.ok(flags.some((flag) => flag.detail.includes("Confirm with counsel")));
  });

  it("builds track brief and gantt lane groups", () => {
    const context = buildPlanDraftTrackContext({
      companies,
      sharing: { ...emptySharing(), sharedDecisions: "yes", sharedHr: "yes" },
      routing: {
        planCount: 1,
        mainCompanyIndex: 0,
        foldInCompanyIndexes: [],
        someAnswersFlag: false,
        reason: "Shared HR",
        scopingCallOnly: false,
      },
      sharedAreas: ["foundation", "leadership"],
      companyAreas: { "0": ["hiring"] },
      answers: sampleIntake(),
    });
    assert.ok(context.tracks.length >= 2);
    const lanes = ganttLaneGroupsFromTracks(context.tracks);
    assert.equal(lanes[0]?.laneGroupId, "shared");
    const rows = changeSheetRowsFromTracks(context.tracks);
    assert.ok(rows.length > 0);
    assert.ok(rows.every((row) => Boolean(row.company) && Boolean(row.track)));
  });
});