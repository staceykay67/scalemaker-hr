import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { NextRequest } from "next/server";
import { GET } from "@/app/api/admin/consult/route";
import { POST as resyncPost } from "@/app/api/admin/consult/resync-enrollment/route";
import { ADMIN_SECRET_HEADER } from "@/lib/google-calendar-admin-auth";
import { getConsultStore, resetConsultStoreForTests } from "@/lib/consult-store";

const originalEnv = { ...process.env };
const originalFetch = globalThis.fetch;
const assessmentId = "assessment-12345678";
const adminHeaders = { [ADMIN_SECRET_HEADER]: "expected-admin-secret" };

describe("admin consult routes", () => {
  beforeEach(() => {
    process.env.CONSULT_STORE = "memory";
    delete process.env.DATABASE_URL;
    process.env.GOOGLE_CALENDAR_ADMIN_SECRET = "expected-admin-secret";
    process.env.COMMAND_CENTER_BASE_URL = "https://command.example.test";
    process.env.PLATFORM_API_SECRET = "platform-secret";
    resetConsultStoreForTests();
    globalThis.fetch = (async () => new Response("{}", { status: 200 })) as typeof fetch;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    globalThis.fetch = originalFetch;
    resetConsultStoreForTests();
  });

  it("returns consult including Command Center sync status", async () => {
    const store = getConsultStore();
    await store.markPaid({
      assessmentId,
      email: "jordan@example.com",
      customerName: "Jordan Lee",
      stripeSessionId: "cs_admin_view",
      amountCents: 24900,
    });
    await store.saveCommandCenterSync(assessmentId, {
      commandCenterSyncStatus: "failed",
      commandCenterSyncError: "unreachable",
    });

    const response = await GET(
      new NextRequest(
        `http://localhost:43127/api/admin/consult?assessmentId=${assessmentId}`,
        { headers: adminHeaders }
      )
    );
    const body = (await response.json()) as {
      ok?: boolean;
      consult?: { commandCenterSyncStatus?: string; canResyncEnrollment?: boolean };
    };
    assert.equal(response.status, 200);
    assert.equal(body.consult?.commandCenterSyncStatus, "failed");
    assert.equal(body.consult?.canResyncEnrollment, true);
  });

  it("resyncs enrollment when status is failed", async () => {
    const store = getConsultStore();
    await store.markPaid({
      assessmentId,
      email: "jordan@example.com",
      customerName: "Jordan Lee",
      stripeSessionId: "cs_resync",
      amountCents: 24900,
    });
    await store.saveCommandCenterSync(assessmentId, {
      commandCenterSyncStatus: "failed",
      commandCenterSyncError: "down",
    });

    let posts = 0;
    globalThis.fetch = (async (input) => {
      if (String(input).includes("/api/platform/v1/enrollments")) posts += 1;
      return new Response("{}", { status: 200 });
    }) as typeof fetch;

    const response = await resyncPost(
      new NextRequest("http://localhost:43127/api/admin/consult/resync-enrollment", {
        method: "POST",
        headers: { ...adminHeaders, "content-type": "application/json" },
        body: JSON.stringify({ assessmentId }),
      })
    );
    const body = (await response.json()) as { ok?: boolean; commandCenterSyncStatus?: string };
    assert.equal(response.status, 200);
    assert.equal(body.commandCenterSyncStatus, "sent");
    assert.equal(posts, 1);
  });
});