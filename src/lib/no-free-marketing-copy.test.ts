import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { BASIC_TIER_BODY } from "@/lib/hris-copy";

const STANDALONE_FREE = /\bfree\b/i;

describe("marketing copy without standalone free", () => {
  it("avoids the word free in assessment and HRis Basic trial strings", () => {
    const home = readFileSync(path.resolve("src/app/page.tsx"), "utf8");
    assert.match(home, /Take the Complimentary HR Assessment/);
    assert.equal(STANDALONE_FREE.test(home), false);

    const aboutStep = readFileSync(path.resolve("src/components/assessment-about-step.tsx"), "utf8");
    const wizardIntro = aboutStep.match(
      /Complimentary, about 10 minutes\. 18 statements across six areas\. Instant scored results,\s*\n\s*yours to keep\./
    );
    assert.ok(wizardIntro);

    const services = readFileSync(path.resolve("src/app/services/page.tsx"), "utf8");
    assert.match(services, /Complimentary HR Assessment/);
    assert.equal(
      STANDALONE_FREE.test(
        services.slice(
          services.indexOf("Flexible ways"),
          services.indexOf("Flexible ways") + 1200
        )
      ),
      false
    );

    assert.match(BASIC_TIER_BODY, /90-day no charge trial/);

    const snippets = [wizardIntro![0], BASIC_TIER_BODY];
    for (const snippet of snippets) {
      assert.equal(STANDALONE_FREE.test(snippet), false, snippet);
    }
  });
});