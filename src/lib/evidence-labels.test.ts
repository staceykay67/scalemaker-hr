import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { SCORED_QUESTIONS } from "@/lib/assessment-data";
import {
  EVIDENCE_LABELS_FOOTNOTE,
  EVIDENCE_SELF_REPORTED_LABEL,
  areaResultsListLine,
  shouldShowSelfReportedLabel,
} from "@/lib/evidence-labels";
import { renderProspectResultsEmail } from "@/lib/results-email";
import { scoreAssessment } from "@/lib/scoring";

const DASH = /[—–]/;

function fill(value: string, overrides: Record<string, string> = {}) {
  const likert: Record<string, string> = {};
  for (const question of SCORED_QUESTIONS) likert[question.id] = overrides[question.id] ?? value;
  return likert;
}

describe("evidence labels", () => {
  it("shows Self-reported for scored areas and overall in results email without changing scores", () => {
    const likert = fill("agree", { q9: "unsure" });
    const scores = scoreAssessment(likert, []);
    const email = renderProspectResultsEmail({ firstName: "Jordan", scores });

    assert.equal(email.kind, "results");
    assert.match(email.text, /Your People & Growth Readiness Score is 80%: Scale Ready/);
    assert.match(email.text, new RegExp(`^${EVIDENCE_SELF_REPORTED_LABEL}$`, "m"));
    assert.match(
      email.text,
      /HR Foundation and Compliance: 80% · Self-reported \(based on 2 of 3 statements\)/
    );
    assert.equal(scores.displayPercent, 80);
    assert.match(email.text, /Hiring, Onboarding and Retention: 80% · Self-reported/);
    assert.equal(email.text.includes(EVIDENCE_LABELS_FOOTNOTE), true);
    assert.equal(email.html.includes(EVIDENCE_SELF_REPORTED_LABEL), true);
    assert.equal(email.html.includes(EVIDENCE_LABELS_FOOTNOTE), true);
    assert.equal(DASH.test(email.text), false);
    assert.equal(DASH.test(EVIDENCE_LABELS_FOOTNOTE), false);
  });

  it("omits Self-reported when an area has not enough information", () => {
    const likert = fill("agree");
    delete likert.q7;
    delete likert.q8;
    delete likert.q9;
    const scores = scoreAssessment(likert, []);
    const foundation = scores.categories.find((area) => area.id === "foundation");
    assert.ok(foundation);
    assert.equal(shouldShowSelfReportedLabel(foundation), false);
    assert.match(areaResultsListLine(foundation), /Not enough information/);
    assert.equal(areaResultsListLine(foundation).includes(EVIDENCE_SELF_REPORTED_LABEL), false);
  });

  it("omits overall Self-reported when there is no overall score", () => {
    const likert: Record<string, string> = {};
    for (const question of SCORED_QUESTIONS) {
      if (["q7", "q8", "q9", "q10", "q11", "q12"].includes(question.id)) {
        likert[question.id] = "agree";
      }
    }
    const scores = scoreAssessment(likert, []);
    assert.equal(scores.overallAvailable, false);
    const email = renderProspectResultsEmail({ firstName: "Jordan", scores });
    assert.equal(email.kind, "insufficient");
    assert.equal(
      email.text
        .split("\n")
        .filter((line) => line.trim() === EVIDENCE_SELF_REPORTED_LABEL).length,
      0
    );
    assert.equal(email.text.includes(EVIDENCE_LABELS_FOOTNOTE), true);
  });

  it("includes the footnote exactly once in scored results email text", () => {
    const scores = scoreAssessment(fill("agree"), []);
    const email = renderProspectResultsEmail({ firstName: "Jordan", scores });
    const count = email.text.split(EVIDENCE_LABELS_FOOTNOTE).length - 1;
    assert.equal(count, 1);
  });
});