import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isSiteNavActive } from "@/lib/site-nav";

describe("site nav active state", () => {
  it("highlights Home only on the exact home path", () => {
    assert.equal(isSiteNavActive("/", "/"), true);
    assert.equal(isSiteNavActive("/approach", "/"), false);
    assert.equal(isSiteNavActive("/services", "/"), false);
  });

  it("highlights a section and its nested paths", () => {
    assert.equal(isSiteNavActive("/approach", "/approach"), true);
    assert.equal(isSiteNavActive("/services/retainer", "/services"), true);
    assert.equal(isSiteNavActive("/hris", "/hris"), true);
    assert.equal(isSiteNavActive("/hris/demo", "/hris"), true);
    assert.equal(isSiteNavActive("/contact?topic=hris-pilot", "/contact"), true);
  });

  it("does not highlight a sibling section", () => {
    assert.equal(isSiteNavActive("/approach", "/services"), false);
    assert.equal(isSiteNavActive("/hris-extra", "/hris"), false);
  });
});
