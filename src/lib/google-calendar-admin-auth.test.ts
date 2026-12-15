import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { NextRequest } from "next/server";
import {
  ADMIN_SECRET_HEADER,
  authorizedGoogleCalendarAdmin,
} from "@/lib/google-calendar-admin-auth";

const original = { ...process.env };

describe("google calendar admin auth", () => {
  afterEach(() => {
    process.env = { ...original };
  });

  it("rejects a missing or wrong header secret using constant-time compare", () => {
    process.env.GOOGLE_CALENDAR_ADMIN_SECRET = "admin-test-secret";
    const url = "http://localhost:43127/api/admin/consult/regenerate-plan-draft";
    assert.equal(
      authorizedGoogleCalendarAdmin(new NextRequest(url, { method: "POST" })),
      false
    );
    assert.equal(
      authorizedGoogleCalendarAdmin(
        new NextRequest(url, {
          method: "POST",
          headers: { [ADMIN_SECRET_HEADER]: "wrong-secret-value" },
        })
      ),
      false
    );
    assert.equal(
      authorizedGoogleCalendarAdmin(
        new NextRequest(url, {
          method: "POST",
          headers: { [ADMIN_SECRET_HEADER]: "admin-test-secret" },
        })
      ),
      true
    );
  });
});