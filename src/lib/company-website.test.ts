import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { sampleIntake, validateIntake } from "@/lib/consult-intake";
import { looksLikeCompanyWebsiteDomain, normalizeCompanyWebsite } from "@/lib/company-website";

describe("company website", () => {
  it("detects plausible domains for live website checks", () => {
    assert.equal(looksLikeCompanyWebsiteDomain(""), false);
    assert.equal(looksLikeCompanyWebsiteDomain("example"), false);
    assert.equal(looksLikeCompanyWebsiteDomain("example.com"), true);
    assert.equal(looksLikeCompanyWebsiteDomain("https://foo.co.uk"), true);
    assert.equal(looksLikeCompanyWebsiteDomain("127.0.0.1"), false);
  });

  it("allows a blank website and a public domain", () => {
    const blank = validateIntake(sampleIntake({ website: "  " }));
    assert.equal(blank.ok, true);
    if (blank.ok) assert.equal(blank.value.website, "");

    const domain = normalizeCompanyWebsite("example.com");
    assert.equal(domain.ok, true);
    if (domain.ok) assert.equal(domain.url, "https://example.com/");
  });

  it("rejects private and non-http websites", () => {
    for (const value of ["http://127.0.0.1", "http://169.254.169.254", "http://10.1.2.3", "http://localhost/admin", "javascript:alert(1)"]) {
      const result = normalizeCompanyWebsite(value);
      assert.equal(result.ok, false, value);
    }
    const intake = validateIntake(sampleIntake({ website: "http://192.168.0.8" }));
    assert.equal(intake.ok, false);
  });
});
