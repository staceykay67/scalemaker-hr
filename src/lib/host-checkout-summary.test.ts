import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { quotePlanAreas } from "@/lib/plan-pricing";
import {
  hostCheckoutClientReady,
  hostCheckoutSendSummary,
  hostedCheckoutAmountCents,
} from "@/lib/host-checkout-summary";

describe("host checkout summary", () => {
  it("computes percent-off amounts and summary lines", () => {
    const quoted = quotePlanAreas(["foundation", "hiring"]);
    assert.equal(quoted.ok, true);
    if (!quoted.ok) return;
    assert.equal(hostedCheckoutAmountCents(quoted.quote, { mode: "percent", percentOff: 25 }), 18675);
    assert.match(
      hostCheckoutSendSummary("Jordan Lee", quoted.quote, { mode: "percent", percentOff: 25 }),
      /Jordan Lee will get a link to pay \$186\.75 \(25% off \$249\)\./
    );
  });

  it("requires name and valid email before send", () => {
    assert.equal(hostCheckoutClientReady("", "bad"), false);
    assert.equal(hostCheckoutClientReady("Jordan Lee", "jordan@example.com"), true);
  });
});