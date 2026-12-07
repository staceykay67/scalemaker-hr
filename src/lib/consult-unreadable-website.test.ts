import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  clientUnreadableWebsiteReachabilityLine,
  consultPlanDocUnreadableWebsiteNote,
  staceyUnreadableWebsiteFlagLine,
} from "@/lib/consult-unreadable-website";
import { staceyPlanDraftSubject } from "@/lib/plan-mail";

describe("unreadable website notices", () => {
  it("formats doc, Stacey, and client lines", () => {
    const sample = { url: "https://midgetwidget.com/", reason: "The company website could not be found." };
    assert.match(consultPlanDocUnreadableWebsiteNote(sample), /could not be read: The company website could not be found/);
    assert.match(staceyUnreadableWebsiteFlagLine(sample), /⚠ Website could not be read: https:\/\/midgetwidget.com\//);
    assert.match(clientUnreadableWebsiteReachabilityLine(sample), /reply with the correct address/);
    assert.equal(
      staceyPlanDraftSubject({
        assessmentId: "assessment-12345678",
        stage: "complete",
        companyName: "Jordan Lee",
      }),
      "Plan draft complete assessment-12345678 Jordan Lee"
    );
  });
});