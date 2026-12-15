import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { NextRequest } from "next/server";
import { GET } from "@/app/api/cron/consult-intake-reminders/route";

const original = { ...process.env };

describe("GET /api/cron/consult-intake-reminders", () => {
  afterEach(() => {
    process.env = { ...original };
  });

  it("returns 401 when CRON_SECRET is not configured", async () => {
    delete process.env.CRON_SECRET;
    const response = await GET(new NextRequest("http://localhost:43127/api/cron/consult-intake-reminders"));
    assert.equal(response.status, 401);
    const body = (await response.json()) as { ok?: boolean };
    assert.equal(body.ok, false);
  });

  it("returns 401 when the secret does not match", async () => {
    process.env.CRON_SECRET = "test-cron-secret";
    const response = await GET(
      new NextRequest("http://localhost:43127/api/cron/consult-intake-reminders", {
        headers: { authorization: "Bearer wrong" },
      })
    );
    assert.equal(response.status, 401);
  });
});