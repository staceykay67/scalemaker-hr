import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  CONSULTANT_HOST_HELP_STEPS,
  CONSULTANT_HOST_HELP_TROUBLE,
} from "@/lib/consultant-host-help-copy";

const DASH = /[—–]/;

describe("consultant host help copy", () => {
  it("uses Complimentary and avoids em or en dashes", () => {
    const text = [...CONSULTANT_HOST_HELP_STEPS, ...CONSULTANT_HOST_HELP_TROUBLE].join("\n");
    assert.equal(DASH.test(text), false);
    assert.match(text, /Complimentary/);
    assert.match(text, /707.*722-5347/);
  });
});