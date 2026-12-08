import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { NextRequest } from "next/server";
import { GET } from "@/app/api/cron/consult-prep-sync/route";

const original = { ...process.env };

describe("GET /api/cron/consult-prep-sync authorization", () => {
  afterEach(() => {
    process.env = { ...original };
  });

  it("returns 401 when the cron secret is not configured", async () => {
    delete process.env.CRON_SECRET;
    const response = await GET(new NextRequest("http://localhost:43127/api/cron/consult-prep-sync"));
    assert.equal(response.status, 401);
    const body = (await response.json()) as { ok?: boolean };
    assert.equal(body.ok, false);
  });

  it("returns 401 when the bearer token does not match", async () => {
    process.env.CRON_SECRET = "test-cron-secret";
    const response = await GET(
      new NextRequest("http://localhost:43127/api/cron/consult-prep-sync", {
        headers: { authorization: "Bearer wrong" },
      })
    );
    assert.equal(response.status, 401);
  });

  it("returns 401 when the cron header does not match", async () => {
    process.env.CRON_SECRET = "test-cron-secret";
    const response = await GET(
      new NextRequest("http://localhost:43127/api/cron/consult-prep-sync", {
        headers: { "x-cron-secret": "wrong" },
      })
    );
    assert.equal(response.status, 401);
  });

  it("accepts the bearer token and reconciles", async () => {
    process.env.CRON_SECRET = "test-cron-secret";
    process.env.CONSULT_STORE = "memory";
    process.env.GOOGLE_CALENDAR_MOCK = "1";
    const response = await GET(
      new NextRequest("http://localhost:43127/api/cron/consult-prep-sync", {
        headers: { authorization: "Bearer test-cron-secret" },
      })
    );
    assert.equal(response.status, 200);
    const body = (await response.json()) as { ok?: boolean; checked?: number };
    assert.equal(body.ok, true);
    assert.equal(body.checked, 0);
  });
});
