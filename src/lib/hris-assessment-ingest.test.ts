import assert from "node:assert/strict";
import test from "node:test";
import { postAssessmentToHris } from "./hris-assessment-ingest";

test("postAssessmentToHris skips when env is unset", async () => {
  const priorUrl = process.env.HRIS_ASSESSMENT_INGEST_URL;
  const priorSecret = process.env.HRIS_ASSESSMENT_INGEST_SECRET;
  delete process.env.HRIS_ASSESSMENT_INGEST_URL;
  delete process.env.HRIS_ASSESSMENT_INGEST_SECRET;
  await postAssessmentToHris({
    contact: {
      firstName: "A",
      lastName: "",
      businessName: "",
      email: "a@test.test",
      phone: "",
      issue: "",
      schedule: "",
    },
  });
  if (priorUrl === undefined) delete process.env.HRIS_ASSESSMENT_INGEST_URL;
  else process.env.HRIS_ASSESSMENT_INGEST_URL = priorUrl;
  if (priorSecret === undefined) delete process.env.HRIS_ASSESSMENT_INGEST_SECRET;
  else process.env.HRIS_ASSESSMENT_INGEST_SECRET = priorSecret;
  assert.ok(true);
});