import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { multiCompanyEnabled } from "@/lib/multi-company-flag";

const originalEnv = { ...process.env };

describe("multiCompanyEnabled", () => {
  beforeEach(() => {
    delete process.env.NEXT_PUBLIC_MULTI_COMPANY;
    delete process.env.MULTI_COMPANY_ENABLED;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("defaults to off", () => {
    assert.equal(multiCompanyEnabled(), false);
  });

  it("turns on with NEXT_PUBLIC_MULTI_COMPANY=1", () => {
    process.env.NEXT_PUBLIC_MULTI_COMPANY = "1";
    assert.equal(multiCompanyEnabled(), true);
  });

  it("turns on with MULTI_COMPANY_ENABLED=true on the server", () => {
    process.env.MULTI_COMPANY_ENABLED = "true";
    assert.equal(multiCompanyEnabled(), true);
  });
});