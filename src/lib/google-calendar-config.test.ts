import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { GOOGLE_OAUTH_SCOPES } from "@/lib/google-calendar-config";

describe("google oauth scopes", () => {
  it("includes calendar and least-privilege Drive file scope", () => {
    assert.match(GOOGLE_OAUTH_SCOPES, /calendar\.freebusy/);
    assert.match(GOOGLE_OAUTH_SCOPES, /calendar\.events/);
    assert.match(GOOGLE_OAUTH_SCOPES, /drive\.file/);
  });
});