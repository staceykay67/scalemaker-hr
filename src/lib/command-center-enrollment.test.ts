import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { CONSULT_PRODUCT } from "@/lib/consult-copy";
import {
  buildPlatformEnrollmentBody,
  postPlatformEnrollment,
  runCommandCenterEnrollmentSync,
} from "@/lib/command-center-enrollment";
import { fulfillConsultCheckoutEvent } from "@/lib/consult-fulfillment";
import { MemoryConsultStore } from "@/lib/consult-store";
import { sampleIntake } from "@/lib/consult-intake";

const originalEnv = { ...process.env };
const originalFetch = globalThis.fetch;
const assessmentId = "assessment-12345678";

function minimalPaidRecord(overrides: Parameters<typeof buildBodyRecord>[0] = {}) {
  return buildBodyRecord(overrides);
}

function buildBodyRecord(
  overrides: Partial<import("@/lib/consult-store").ConsultRecord> = {}
): import("@/lib/consult-store").ConsultRecord {
  return {
    assessmentId,
    email: "jordan@example.com",
    customerName: "Jordan Lee",
    groupId: null,
    companyAreasEncoded: null,
    stripeSessionId: "cs_test_enroll",
    paidAt: new Date().toISOString(),
    bookingClickedAt: null,
    bookedAt: null,
    bookingStart: null,
    bookingEventId: null,
    prepEventId: null,
    intake: sampleIntake({ legalName: "Amphibian LLC" }),
    intakeCompleteAt: null,
    intakeResumeToken: null,
    intakeReminder72hSentAt: null,
    intakeReminder24hSentAt: null,
    planGoogleDocId: null,
    websiteUnreadableUrl: null,
    websiteUnreadableReason: null,
    selectedAreas: ["foundation"],
    amountCents: 24900,
    platformId: null,
    approvedAt: null,
    platformSyncStatus: null,
    platformSyncError: null,
    commandCenterSyncStatus: null,
    commandCenterSyncError: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

function checkoutEvent(sessionId: string, amountTotal: number, paymentStatus = "paid") {
  return {
    type: "checkout.session.completed",
    data: {
      object: {
        id: sessionId,
        object: "checkout.session",
        mode: "payment",
        payment_status: paymentStatus,
        amount_total: amountTotal,
        client_reference_id: assessmentId,
        customer_email: "jordan@example.com",
        metadata: {
          assessmentId,
          email: "jordan@example.com",
          customerName: "Jordan Lee",
          product: CONSULT_PRODUCT,
          areas: "foundation,leadership",
        },
      },
    },
  };
}

async function drainBackground(): Promise<void> {
  await new Promise<void>((resolve) => setImmediate(resolve));
  await new Promise<void>((resolve) => setImmediate(resolve));
}

describe("command-center enrollment", () => {
  beforeEach(() => {
    process.env.COMMAND_CENTER_BASE_URL = "https://command.example.test";
    process.env.PLATFORM_API_SECRET = "platform-secret";
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    globalThis.fetch = originalFetch;
  });

  it("builds the enrollment wire body for a paid consult", () => {
    const body = buildPlatformEnrollmentBody(minimalPaidRecord());
    assert.deepEqual(body, {
      eventId: "web_cs_test_enroll",
      companyName: "Amphibian LLC",
      ownerEmail: "jordan@example.com",
      serviceId: "project_plan",
      amountPaidCents: 24900,
      stripeRef: "cs_test_enroll",
      source: "website",
    });
  });

  it("posts enrollment with platform secret header", async () => {
    let url = "";
    let headers: Record<string, string> = {};
    let bodyText = "";
    globalThis.fetch = (async (input, init) => {
      url = String(input);
      headers = Object.fromEntries(new Headers(init?.headers).entries());
      bodyText = String(init?.body ?? "");
      return new Response("{}", { status: 200 });
    }) as typeof fetch;

    const body = buildPlatformEnrollmentBody(minimalPaidRecord());
    assert.ok(body);
    const result = await postPlatformEnrollment(body);
    assert.equal(result.ok, true);
    assert.match(url, /\/api\/platform\/v1\/enrollments$/);
    assert.equal(headers["x-platform-secret"], "platform-secret");
    const sent = JSON.parse(bodyText) as Record<string, unknown>;
    assert.equal(sent.eventId, "web_cs_test_enroll");
    assert.equal(sent.serviceId, "project_plan");
  });

  it("marks paid consult sent after fulfillment posts once", async () => {
    let enrollmentPosts = 0;
    globalThis.fetch = (async (input) => {
      if (String(input).includes("/api/platform/v1/enrollments")) {
        enrollmentPosts += 1;
        return new Response("{}", { status: 200 });
      }
      throw new Error(`unexpected fetch ${String(input)}`);
    }) as typeof fetch;

    const store = new MemoryConsultStore();
    const result = await fulfillConsultCheckoutEvent(
      store,
      checkoutEvent("cs_paid_once", 24900)
    );
    assert.equal(result.paid, true);
    assert.equal(result.alreadyPaid, false);
    await drainBackground();
    assert.equal(enrollmentPosts, 1);
    const row = await store.getBySessionId("cs_paid_once");
    assert.equal(row?.commandCenterSyncStatus, "sent");
  });

  it("does not post enrollment again on duplicate webhook", async () => {
    let enrollmentPosts = 0;
    globalThis.fetch = (async (input) => {
      if (String(input).includes("/api/platform/v1/enrollments")) {
        enrollmentPosts += 1;
        return new Response("{}", { status: 200 });
      }
      throw new Error(`unexpected fetch ${String(input)}`);
    }) as typeof fetch;

    const store = new MemoryConsultStore();
    const event = checkoutEvent("cs_dup_webhook", 24900);
    await fulfillConsultCheckoutEvent(store, event);
    await drainBackground();
    await fulfillConsultCheckoutEvent(store, event);
    await drainBackground();
    assert.equal(enrollmentPosts, 1);
  });

  it("posts enrollment for a complimentary zero-dollar checkout", async () => {
    let enrollmentPosts = 0;
    let amountPaid: number | null = null;
    globalThis.fetch = (async (input, init) => {
      if (String(input).includes("/api/platform/v1/enrollments")) {
        enrollmentPosts += 1;
        amountPaid = (JSON.parse(String(init?.body)) as { amountPaidCents: number }).amountPaidCents;
        return new Response("{}", { status: 200 });
      }
      throw new Error(`unexpected fetch ${String(input)}`);
    }) as typeof fetch;

    const store = new MemoryConsultStore();
    await fulfillConsultCheckoutEvent(
      store,
      checkoutEvent("cs_zero", 0, "no_payment_required")
    );
    await drainBackground();
    assert.equal(enrollmentPosts, 1);
    assert.equal(amountPaid, 0);
  });

  it("still fulfills when Command Center is down and records failed sync", async () => {
    let attempts = 0;
    globalThis.fetch = (async (input) => {
      if (String(input).includes("/api/platform/v1/enrollments")) {
        attempts += 1;
        return new Response(JSON.stringify({ error: "down" }), { status: 503 });
      }
      throw new Error(`unexpected fetch ${String(input)}`);
    }) as typeof fetch;

    const store = new MemoryConsultStore();
    const result = await fulfillConsultCheckoutEvent(
      store,
      checkoutEvent("cs_cc_down", 24900)
    );
    assert.equal(result.paid, true);
    await new Promise<void>((resolve) => setTimeout(resolve, 700));
    assert.equal(attempts, 3);
    const row = await store.getBySessionId("cs_cc_down");
    assert.equal(row?.commandCenterSyncStatus, "failed");
    assert.ok(row?.paidAt);
  });

  it("skips enrollment when platform env vars are unset", async () => {
    delete process.env.COMMAND_CENTER_BASE_URL;
    delete process.env.PLATFORM_API_SECRET;
    let enrollmentPosts = 0;
    globalThis.fetch = (async (input) => {
      if (String(input).includes("/api/platform/v1/enrollments")) {
        enrollmentPosts += 1;
      }
      return new Response("{}", { status: 200 });
    }) as typeof fetch;

    const store = new MemoryConsultStore();
    const record = minimalPaidRecord();
    await store.markPaid({
      assessmentId: record.assessmentId,
      email: record.email,
      customerName: record.customerName,
      stripeSessionId: record.stripeSessionId!,
      amountCents: record.amountCents,
    });
    const saved = await store.getByAssessmentId(assessmentId);
    assert.ok(saved);
    await runCommandCenterEnrollmentSync(store, saved);
    assert.equal(enrollmentPosts, 0);
    const after = await store.getByAssessmentId(assessmentId);
    assert.equal(after?.commandCenterSyncStatus, null);
  });
});