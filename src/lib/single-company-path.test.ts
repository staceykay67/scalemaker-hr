import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { SCORED_QUESTIONS } from "@/lib/assessment-data";
import { buildAssessmentFormspreePayload } from "@/lib/form-payloads";
import { intakeSummary, sampleIntake } from "@/lib/consult-intake";
import { parseCheckoutRequest, createConsultCheckoutSession } from "@/lib/consult-checkout";
import { renderProspectResultsEmail } from "@/lib/results-email";
import { planLineItems, PLAN_AMOUNTS } from "@/lib/plan-pricing";
import { scoreAssessment } from "@/lib/scoring";
import { MemoryConsultStore } from "@/lib/consult-store";

const contact = {
  firstName: "Jordan",
  lastName: "Lee",
  businessName: "Northwind",
  email: "jordan@example.com",
  phone: "",
  issue: "",
  schedule: "yes",
};

function likert(value: string) {
  return Object.fromEntries(SCORED_QUESTIONS.map((question) => [question.id, value]));
}

describe("single-company path regression", () => {
  it("keeps intakeSummary byte-for-byte for sampleIntake", () => {
    const summary = intakeSummary(sampleIntake());
  const baseline = `Legal name: Jordan Lee
Website: example.com
Industry: Specialty trades
States and locations: Arizona; Two locations
Size from assessment: 10 to 24
Headcount: 18 full-time, 4 part-time, 0 seasonal, 2 contractors
Who does HR: Owner or founder
HR hours per week: 5
Payroll, HRis, and time tools: QuickBooks payroll, spreadsheets, and a shared inbox
12-month turnover: 4 left (About 18.2% turnover)
Roles that turn over most: Field leads and drivers
Open or hard-to-fill roles: Two field leads have been open for months
12-month hiring plans: Add one office coordinator this year
Handbook: Yes, last updated 2022
Job descriptions: No
1:1 cadence: Informal, when something is wrong
Review cadence: No formal reviews
Current employee-relations issue, claim, or agency matter: No
90-day win: A written 90-day plan the owner can run without adding an HR hire.
Internal owners: Jordan Lee, owner
Hours they can give: 3 hours a week
Budget range for follow-on help: Not sure yet
Anything else: (none)`;
    assert.equal(summary, baseline);
  });

  it("keeps results email copy and plan offer amounts for two areas", () => {
    const scores = scoreAssessment(likert("agree"), []);
    const email = renderProspectResultsEmail({ firstName: "Jordan", scores });
    assert.match(email.text, /\$249/);
    assert.match(email.text, /\$378/);
    assert.match(email.text, /\$449/);
    assert.equal(email.text.includes("Scorecard by company"), false);
  });

  it("keeps formspree payload keys without multi-company fields", () => {
    const baseline = buildAssessmentFormspreePayload({
      contact,
      likert: likert("agree"),
      risks: ["none"],
      completedAt: "2026-12-11T12:00:00.000Z",
    });
    const again = buildAssessmentFormspreePayload({
      contact,
      likert: likert("agree"),
      risks: ["none"],
      completedAt: "2026-12-11T12:00:00.000Z",
    });
    assert.deepEqual(Object.keys(again).sort(), Object.keys(baseline).sort());
    assert.equal(again.groupId, undefined);
  });

  it("quotes checkout at PLAN_AMOUNTS only", async () => {
    const parsed = parseCheckoutRequest({
      assessmentId: "assessment-12345678",
      email: "jordan@example.com",
      name: "Jordan Lee",
      areas: ["foundation", "leadership"],
    });
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;
    assert.equal(parsed.multi, false);
    assert.equal(parsed.quote.amountCents, PLAN_AMOUNTS[2]);
    const calls: unknown[] = [];
    await createConsultCheckoutSession({
      createSession: async (params) => {
        calls.push(params);
        return { id: "cs_test_single", url: "https://checkout.stripe.com/c/pay/cs_test_single" };
      },
      store: new MemoryConsultStore(),
      origin: "http://localhost:43127",
      quote: parsed.quote,
      assessmentId: parsed.assessmentId,
      email: parsed.email,
      name: parsed.name,
      multi: false,
    });
    const params = calls[0] as { metadata?: Record<string, string>; line_items?: unknown[] };
    assert.equal(params.metadata?.groupId, undefined);
    assert.equal(planLineItems(parsed.quote).length, 1);
  });
});