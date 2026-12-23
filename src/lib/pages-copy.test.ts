import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  comingNextItems,
  comingNextPage,
  faqItems,
  faqPage,
} from "@/lib/pages-copy";

describe("framework pages copy", () => {
  it("defines FAQ content and empty roadmap", () => {
    assert.equal(Array.isArray(comingNextItems), true);
    assert.equal(Array.isArray(faqItems), true);
    assert.equal(comingNextItems.length, 0);
    assert.equal(faqItems.length, 11);
    assert.equal(comingNextPage.emptyNote, "More coming soon.");
    assert.equal(faqPage.contactHref, "/contact");
    assert.equal(
      faqItems.some((item) => item.question.includes("Complimentary HR Assessment")),
      true
    );
    assert.equal(
      faqItems.some((item) => /self-serve checkout/i.test(item.answer)),
      true
    );
  });
});