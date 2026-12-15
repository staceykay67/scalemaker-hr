import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  comingNextItems,
  comingNextPage,
  faqItems,
  faqPage,
} from "@/lib/pages-copy";

describe("framework pages copy", () => {
  it("defines empty lists and empty-state notes", () => {
    assert.equal(Array.isArray(comingNextItems), true);
    assert.equal(Array.isArray(faqItems), true);
    assert.equal(comingNextItems.length, 0);
    assert.equal(faqItems.length, 0);
    assert.equal(comingNextPage.emptyNote, "More coming soon.");
    assert.equal(faqPage.emptyNote, "More coming soon. Have a question now?");
    assert.equal(faqPage.contactHref, "/contact");
  });
});