import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { buildDocsInsertRequests, createConsultPlanGoogleDoc } from "@/lib/google-drive-client";

const original = { ...process.env };

describe("google drive client", () => {
  afterEach(() => {
    process.env = { ...original };
  });

  it("builds Docs API insert requests with heading styles", () => {
    const requests = buildDocsInsertRequests([
      { style: "HEADING_1", text: "Client info" },
      { style: "NORMAL", text: "Details" },
    ]);
    assert.equal(requests.length, 3);
    assert.deepEqual((requests[0] as { insertText: { text: string } }).insertText.text, "Client info\n");
  });

  it("creates a mock consult plan doc when calendar mock mode is on", async () => {
    process.env.GOOGLE_CALENDAR_MOCK = "1";
    const result = await createConsultPlanGoogleDoc({
      title: "12.04.2026 Example Co",
      blocks: [{ style: "NORMAL", text: "Draft body" }],
    });
    assert.match(result.url, /docs\.google\.com\/document\/d\//);
    assert.match(result.docId, /^mock-doc-/);
  });
});