import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { sampleIntake } from "@/lib/consult-intake";
import { syncConsultPlanGoogleDoc } from "@/lib/consult-plan-google-doc";
import { resetConsultStoreForTests } from "@/lib/consult-store";

const original = { ...process.env };

describe("syncConsultPlanGoogleDoc", () => {
  afterEach(() => {
    process.env = { ...original };
    resetConsultStoreForTests();
  });

  it("stores a new doc id and updates the same doc on follow-up", async () => {
    process.env.CONSULT_STORE = "memory";
    process.env.GOOGLE_CALENDAR_MOCK = "1";
    const store = (await import("@/lib/consult-store")).getConsultStore();
    const paid = await store.markPaid({
      assessmentId: "assessment-12345678",
      email: "jordan@example.com",
      customerName: "Tester Company",
      stripeSessionId: "cs_doc_test",
      selectedAreas: ["foundation"],
      amountCents: 24900,
    });

    const first = await syncConsultPlanGoogleDoc({
      record: paid.record,
      answers: sampleIntake({ legalName: "Tester Company" }),
      draft: "Days 1-30\nPlan start.",
      areaNames: ["Foundation"],
    });
    assert.ok(first?.docId);
    const afterCreate = await store.getByAssessmentId("assessment-12345678");
    assert.equal(afterCreate?.planGoogleDocId, first.docId);

    const second = await syncConsultPlanGoogleDoc({
      record: afterCreate!,
      answers: sampleIntake({ legalName: "Tester Company", turnover: "Updated turnover." }),
      draft: "Days 1-30\nPlan start.\nDays 31-60\nMore detail.",
      areaNames: ["Foundation"],
    });
    assert.equal(second?.docId, first.docId);
  });
});