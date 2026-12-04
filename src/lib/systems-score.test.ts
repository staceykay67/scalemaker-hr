import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  INCLUDED_WITH_HRIS,
  emptySystemsAnswers,
  readSystemsAnswers,
  type SystemsAnswers,
} from "@/lib/systems-data";
import { systemsMapEnabled } from "@/lib/systems-flag";
import {
  SYSTEMS_BAND_COPY,
  SYSTEMS_CLOSING,
  SYSTEMS_DISPLAY_BANDS,
  SYSTEMS_RECOMMENDATION_CUTOFFS,
  SYSTEMS_SUPPRESSED,
  SYSTEMS_WEIGHTS,
  countOperatingStates,
  formatSystemsLead,
  recommendationForScore,
  renewalWithinSixMonths,
  scoreSystems,
  systemsBandForScore,
  systemsCardModel,
} from "@/lib/systems-score";

function answers(partial: Partial<SystemsAnswers> = {}): SystemsAnswers {
  return {
    ...emptySystemsAnswers(),
    ...partial,
    tools: { ...emptySystemsAnswers().tools, ...partial.tools },
    toolsOther: { ...partial.toolsOther },
    sheetTracksOther: partial.sheetTracksOther ?? "",
    renewals: { ...emptySystemsAnswers().renewals, ...partial.renewals },
  };
}

describe("systems score weights and cutoffs", () => {
  it("uses 25/25/25/10/15 and the locked recommendation cutoffs", () => {
    assert.equal(SYSTEMS_WEIGHTS.fragmentation, 0.25);
    assert.equal(SYSTEMS_WEIGHTS.rekeying, 0.25);
    assert.equal(SYSTEMS_WEIGHTS.compliance, 0.25);
    assert.equal(SYSTEMS_WEIGHTS.cost, 0.1);
    assert.equal(SYSTEMS_WEIGHTS.dependency, 0.15);
    assert.equal(
      SYSTEMS_WEIGHTS.fragmentation +
        SYSTEMS_WEIGHTS.rekeying +
        SYSTEMS_WEIGHTS.compliance +
        SYSTEMS_WEIGHTS.cost +
        SYSTEMS_WEIGHTS.dependency,
      1
    );
    assert.equal(SYSTEMS_RECOMMENDATION_CUTOFFS.fullBelow, 45);
    assert.equal(SYSTEMS_RECOMMENDATION_CUTOFFS.partialMax, 74);
    assert.equal(SYSTEMS_RECOMMENDATION_CUTOFFS.stayAt, 75);
    assert.equal(recommendationForScore(44), "Full move to HRis");
    assert.equal(recommendationForScore(45), "Partial move to HRis");
    assert.equal(recommendationForScore(74), "Partial move to HRis");
    assert.equal(recommendationForScore(75), "Stay with consultant support");
    assert.equal(SYSTEMS_DISPLAY_BANDS.connectedAt, 75);
    assert.equal(SYSTEMS_DISPLAY_BANDS.stretchedAt, 45);
    assert.equal(systemsBandForScore(75), "connected");
    assert.equal(systemsBandForScore(74), "stretched");
    assert.equal(systemsBandForScore(45), "stretched");
    assert.equal(systemsBandForScore(44), "breaking");
    assert.deepEqual(
      Object.values(SYSTEMS_BAND_COPY).map((band) => band.name),
      ["Connected", "Stretched", "Breaking"]
    );
  });
});

describe("scoreSystems", () => {
  it("scores a connected tool map and keeps the recommendation off the card", () => {
    const result = scoreSystems(
      answers({
        tools: {
          payroll: ["ADP"],
          records: ["BambooHR"],
        },
        monthlySpend: "Under $250",
        adminWho: "Office or operations manager",
        backup: "Yes",
        frustrations: ["Hard to use"],
        hirePlaces: "1",
        sharing: "Yes, mostly",
        i9: "In an HR or payroll system",
      }),
      { states: "Arizona", q8: "strongly_agree", q21: "strongly_agree", risks: ["none"] }
    );

    assert.equal(result.suppressed, false);
    assert.equal(result.score, 100);
    assert.equal(result.band, "connected");
    assert.equal(result.recommendation, "Stay with consultant support");
    assert.equal(result.weakSpots.length, 2);

    const card = systemsCardModel(result);
    assert.equal(card.score, 100);
    assert.equal(card.bandName, "Connected");
    assert.equal(card.weakSpots.length, 2);
    assert.equal(card.closing, SYSTEMS_CLOSING);
    const visible = JSON.stringify(card);
    assert.equal(/Full move|Partial move|Stay with consultant/.test(visible), false);
    assert.equal(/pricing|savings|\$\d/i.test(visible), false);
  });

  it("scores a breaking map under 45 as a full-move hypothesis", () => {
    const result = scoreSystems(
      answers({
        tools: {
          payroll: ["ADP", "Paychex", "Gusto", "QuickBooks Payroll", "Paycom"],
          time: ["Homebase", "When I Work", "Deputy", "TSheets/QuickBooks Time", "Payroll's own timeclock"],
          benefits: ["Broker portal", "Carrier websites", "PEO", "Payroll's benefits module", "Employee Navigator"],
          records: ["BambooHR", "Rippling", "Gusto", "Paylocity/Paycom HR", "Zenefits/TriNet"],
          documents: ["Email attachments", "None / paper"],
          hiring: ["Indeed", "LinkedIn", "ZipRecruiter", "Workable", "JazzHR", "BambooHR Hiring"],
        },
        monthlySpend: "$5,000+",
        adminWho: "Owner",
        backup: "No",
        frustrations: ["Typing the same info twice", "Only one person knows how", "Hard to use"],
        hirePlaces: "4 or more",
        sharing: "No, we re-enter it or export and import",
        i9: "Paper in a file cabinet",
      }),
      {
        states: "Arizona and Utah",
        q8: "disagree",
        q21: "strongly_disagree",
        risks: ["wage", "policies", "licenses"],
      }
    );

    assert.equal(result.subs.find((sub) => sub.id === "fragmentation")?.score, 0);
    assert.equal(result.subs.find((sub) => sub.id === "rekeying")?.score, 0);
    assert.equal(result.subs.find((sub) => sub.id === "compliance")?.score, 0);
    assert.equal(result.subs.find((sub) => sub.id === "cost")?.score, 0);
    assert.equal(result.subs.find((sub) => sub.id === "dependency")?.score, 0);
    assert.equal(result.score, 0);
    assert.equal(result.band, "breaking");
    assert.equal(result.recommendation, "Full move to HRis");
    assert.deepEqual(
      result.weakSpots.map((spot) => spot.id),
      ["fragmentation", "rekeying"]
    );
  });

  it("hides the number when 40% or more of the inputs are unknown", () => {
    const mostlyKnown = scoreSystems(
      answers({
        tools: { payroll: ["Gusto"] },
        adminWho: "Owner",
        backup: "Partly",
        hirePlaces: "2",
        sharing: "Some do",
      })
    );
    assert.equal(mostlyKnown.suppressed, false);
    assert.equal(mostlyKnown.dontKnowRatio, 3 / 8);

    const tooThin = scoreSystems(
      answers({
        tools: { payroll: ["Gusto"] },
        adminWho: "Owner",
        backup: "Partly",
        hirePlaces: "2",
      })
    );
    assert.equal(tooThin.suppressed, true);
    assert.equal(tooThin.score, null);
    assert.equal(tooThin.recommendation, null);
    assert.equal(systemsCardModel(tooThin).message, SYSTEMS_SUPPRESSED);
    assert.deepEqual(systemsCardModel(tooThin).weakSpots, []);
  });

  it("treats renewal months as optional", () => {
    const base = answers({
      tools: { payroll: ["ADP"] },
      monthlySpend: "Under $250",
      adminWho: "One HR person",
      backup: "Yes",
      frustrations: ["Hard to use"],
      hirePlaces: "1",
      sharing: "Some do",
      i9: "In an HR or payroll system",
    });
    const without = scoreSystems(base, { now: new Date("2026-10-19T12:00:00Z") });
    const withMonth = scoreSystems(
      { ...base, renewals: { ...base.renewals, payroll: "Jan" } },
      { now: new Date("2026-10-19T12:00:00Z") }
    );
    assert.equal(without.score, withMonth.score);
    assert.equal(without.renewalWithinSixMonths, "Unknown");
    assert.equal(withMonth.renewalWithinSixMonths, "Yes");
    assert.equal(
      renewalWithinSixMonths(
        { payroll: "Aug", hris: "", benefits: "" },
        new Date("2026-10-19T12:00:00Z")
      ),
      "No"
    );
    assert.equal(
      renewalWithinSixMonths(
        { payroll: "No contract", hris: "", benefits: "" },
        new Date("2026-10-19T12:00:00Z")
      ),
      "No"
    );
  });

  it("parses state lists without treating ordinary words as states", () => {
    assert.equal(countOperatingStates("Arizona"), 1);
    assert.equal(countOperatingStates("Arizona and Utah"), 2);
    assert.equal(countOperatingStates("AZ, UT"), 2);
    assert.equal(countOperatingStates("West Virginia"), 1);
    assert.equal(countOperatingStates("several states"), 2);
    assert.equal(countOperatingStates(""), null);
  });

  it("adds a systems block to the lead fields without a savings figure", () => {
    const fields = formatSystemsLead(
      answers({
        tools: { payroll: ["ADP"], records: ["BambooHR"] },
        monthlySpend: "$250 to $999",
        adminWho: "Owner",
        backup: "Partly",
        frustrations: ["Typing the same info twice"],
        hirePlaces: "2",
        sharing: "Some do",
        i9: "Scanned files or a shared drive",
        renewals: { payroll: "Mar", hris: "No contract", benefits: "I don't know" },
      }),
      { states: "Utah", q8: "agree", q21: "neither", now: new Date("2026-10-19T12:00:00Z") }
    );
    assert.match(fields.systemsSummary, /Systems Score: \d+: /);
    assert.match(fields.systemsSummary, /Recommendation hypothesis: /);
    assert.match(fields.systemsSummary, /Renewal months: Payroll Mar; HR system No contract/);
    assert.equal(/savings|our pric|per employee/i.test(fields.systemsSummary), false);
    assert.equal(fields.systemsScore !== undefined, true);
  });

  it("treats an all-in-one HRIS as one connected system", () => {
    const included = INCLUDED_WITH_HRIS;
    const healthy = {
      monthlySpend: "Under $250",
      adminWho: "Office or operations manager",
      backup: "Yes",
      frustrations: ["Hard to use"],
      hirePlaces: "1",
      sharing: "Yes, mostly",
      i9: "In an HR or payroll system",
    };
    const context = { states: "Arizona", q8: "strongly_agree" as const, q21: "strongly_agree" as const, risks: ["none"] };
    const consolidated = scoreSystems(
      answers({
        ...healthy,
        tools: {
          hris: ["BambooHR"],
          payroll: [included],
          time: [included],
          benefits: [included],
          records: [included],
          documents: [included],
          hiring: [included],
        },
      }),
      context
    );
    const separate = scoreSystems(
      answers({
        ...healthy,
        tools: {
          payroll: ["ADP"],
          time: ["Homebase"],
          benefits: ["Employee Navigator"],
          records: ["BambooHR"],
          documents: ["DocuSign"],
          hiring: ["Indeed"],
          spreadsheets: ["Excel"],
        },
      }),
      context
    );

    assert.equal(consolidated.suppressed, false);
    assert.equal(consolidated.band, "connected");
    assert.ok((consolidated.score ?? 0) >= 75);
    assert.equal(consolidated.subs.find((sub) => sub.id === "fragmentation")?.score, 100);
    assert.equal(consolidated.subs.find((sub) => sub.id === "cost")?.score, 100);
    const consolidatedRekey = consolidated.subs.find((sub) => sub.id === "rekeying")?.score ?? 0;
    const separateRekey = separate.subs.find((sub) => sub.id === "rekeying")?.score ?? 0;
    assert.equal(consolidatedRekey, separateRekey);
    assert.ok(
      (consolidated.subs.find((sub) => sub.id === "fragmentation")?.score ?? 0) >=
        (separate.subs.find((sub) => sub.id === "fragmentation")?.score ?? 0)
    );
    assert.ok((consolidated.subs.find((sub) => sub.id === "cost")?.score ?? 0) > (separate.subs.find((sub) => sub.id === "cost")?.score ?? 0));
  });

  it("loads an older tools map that has no HRIS row and scores it the same way", () => {
    const legacy = {
      tools: { payroll: ["ADP"], records: ["BambooHR"] },
      monthlySpend: "Under $250",
      adminWho: "Office or operations manager",
      backup: "Yes",
      frustrations: ["Hard to use"],
      hirePlaces: "1",
      sharing: "Yes, mostly",
      i9: "In an HR or payroll system",
    };
    const parsed = readSystemsAnswers(legacy);
    assert.ok(parsed);
    assert.deepEqual(parsed?.tools.hris, []);
    assert.equal(parsed?.sheetTracksOther, "");
    const context = { states: "Arizona", q8: "strongly_agree" as const, q21: "strongly_agree" as const, risks: ["none"] };
    const fromLegacy = scoreSystems(parsed as SystemsAnswers, context);
    const direct = scoreSystems(answers(legacy), context);
    assert.equal(fromLegacy.score, 100);
    assert.equal(fromLegacy.band, "connected");
    assert.equal(fromLegacy.score, direct.score);
    assert.deepEqual(
      fromLegacy.subs.map((sub) => sub.score),
      direct.subs.map((sub) => sub.score)
    );
  });

  it("keeps a spreadsheet Other note to 50 characters and drops a password", () => {
    const parsed = readSystemsAnswers({
      tools: { spreadsheets: ["Excel"] },
      sheetTracks: ["PTO", "Other"],
      sheetTracksOther: "team password list",
    });
    assert.equal(parsed?.sheetTracksOther, "");
    const kept = readSystemsAnswers({
      tools: { spreadsheets: ["Excel"] },
      sheetTracks: ["Other"],
      sheetTracksOther: "b".repeat(60),
    });
    assert.equal(kept?.sheetTracksOther.length, 50);
    const fields = formatSystemsLead(
      answers({
        tools: { hris: ["UKG"], payroll: [INCLUDED_WITH_HRIS] },
        sheetTracks: ["Licenses", "Other"],
        sheetTracksOther: "Training matrix",
      })
    );
    assert.match(fields.systemsSummary, /Do you use an HRIS\/HCM\?: UKG/);
    assert.match(fields.systemsSummary, /Payroll: Included with HRIS\/HCM/);
    assert.match(fields.systemsSummary, /Benefits enrollment and administration/);
    assert.match(fields.systemsSummary, /Spreadsheets track: Licenses, Other: Training matrix/);
  });

  it("drops passwords typed into an other-tool field", () => {
    const parsed = readSystemsAnswers({
      tools: { payroll: ["Other (type it)"] },
      toolsOther: { payroll: "password hunter2" },
    });
    assert.equal(parsed?.toolsOther.payroll, undefined);
    assert.deepEqual(parsed?.tools.payroll, ["Other (type it)"]);
  });
});

describe("systems map flag", () => {
  it("honors SYSTEMS_MAP_ENABLED in production and stays off when unset", () => {
    const flag = "SYSTEMS_MAP_ENABLED";
    const env = "VERCEL_ENV";
    const previousFlag = process.env[flag];
    const previousEnv = process.env[env];

    delete process.env[flag];
    delete process.env[env];
    assert.equal(systemsMapEnabled(), true);

    process.env[env] = "preview";
    assert.equal(systemsMapEnabled(), true);

    process.env[flag] = "false";
    assert.equal(systemsMapEnabled(), false);

    process.env[flag] = "true";
    assert.equal(systemsMapEnabled(), true);

    process.env[env] = "production";
    process.env[flag] = "true";
    assert.equal(systemsMapEnabled(), true);

    process.env[flag] = "false";
    assert.equal(systemsMapEnabled(), false);

    delete process.env[flag];
    assert.equal(systemsMapEnabled(), false);

    if (previousFlag === undefined) delete process.env[flag];
    else process.env[flag] = previousFlag;
    if (previousEnv === undefined) delete process.env[env];
    else process.env[env] = previousEnv;
  });
});

describe("systems score and don't-know assessment answers", () => {
  it("treats an old unsure answer as unknown rather than a low score", () => {
    const base = answers({
      tools: { payroll: ["ADP"], records: ["BambooHR"] },
      monthlySpend: "Under $250",
      adminWho: "Office or operations manager",
      backup: "Yes",
      frustrations: ["Hard to use"],
      hirePlaces: "1",
      sharing: "Yes, mostly",
      i9: "In an HR or payroll system",
    });
    const blank = scoreSystems(base, { states: "Arizona", risks: ["none"] });
    const unsure = scoreSystems(base, {
      states: "Arizona",
      q8: "unsure",
      q21: "unsure",
      risks: ["none"],
    });
    assert.equal(unsure.score, blank.score);
    assert.equal(unsure.band, blank.band);
  });
});
