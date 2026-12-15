import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { sampleIntake } from "@/lib/consult-intake";
import {
  staceyPlanWebsiteLine,
  WEBSITE_NONE_BLANK_LINE,
  WEBSITE_NONE_CHECKED_LINE,
} from "@/lib/consult-website-intake";
import { staceyDraftMessage, staceyPlanDraftSubject } from "@/lib/plan-mail";

describe("consult website intake", () => {
  it("formats the Stacey Website line for URL, checkbox, and blank", () => {
    assert.equal(
      staceyPlanWebsiteLine(sampleIntake({ website: "example.com", noWebsite: false })),
      "Website: example.com"
    );
    assert.equal(
      staceyPlanWebsiteLine(sampleIntake({ website: "", noWebsite: true })),
      WEBSITE_NONE_CHECKED_LINE
    );
    assert.equal(
      staceyPlanWebsiteLine(sampleIntake({ website: "", noWebsite: false })),
      WEBSITE_NONE_BLANK_LINE
    );
  });

  it("includes Website on complete emails without changing the subject", () => {
    const base = {
      assessmentId: "assessment-12345678",
      customerEmail: "jordan@example.com",
      draft: "Body",
      stage: "complete" as const,
      companyName: "Jordan Lee",
    };
    const withUrl = staceyDraftMessage({
      ...base,
      answers: sampleIntake({ website: "https://example.org", noWebsite: false }),
    });
    assert.equal(withUrl.subject, staceyPlanDraftSubject({ ...base, stage: "complete" }));
    assert.match(withUrl.text, /Website: https:\/\/example\.org/);

    const checked = staceyDraftMessage({
      ...base,
      answers: sampleIntake({ website: "", noWebsite: true }),
    });
    assert.equal(checked.subject, withUrl.subject);
    assert.match(checked.text, /Website: none \(client checked no website\)/);

    const blank = staceyDraftMessage({
      ...base,
      answers: sampleIntake({ website: "", noWebsite: false }),
    });
    assert.equal(blank.subject, withUrl.subject);
    assert.match(blank.text, /Website: none \(left blank\)/);
  });
});