import { platformConfigured, commandCenterBaseUrl, platformApiSecret } from "@/lib/command-center-platform";
import { prepCompanyName } from "@/lib/consult-prep-event";
import type { ConsultRecord, ConsultStore } from "@/lib/consult-store";

export type CommandCenterSyncStatus = "pending" | "sent" | "failed";

export type PlatformEnrollmentWireBody = {
  eventId: string;
  companyName: string;
  ownerEmail: string;
  serviceId: "project_plan";
  amountPaidCents: number;
  stripeRef: string;
  source: "website";
};

export function buildPlatformEnrollmentBody(record: ConsultRecord): PlatformEnrollmentWireBody | null {
  const stripeRef = record.stripeSessionId?.trim();
  const ownerEmail = record.email?.trim().toLowerCase();
  if (!stripeRef || !ownerEmail || !record.paidAt) return null;
  const companyName = prepCompanyName(record, record.intake);
  return {
    eventId: `web_${stripeRef}`,
    companyName: companyName.trim() || ownerEmail,
    ownerEmail,
    serviceId: "project_plan",
    amountPaidCents: typeof record.amountCents === "number" ? record.amountCents : 0,
    stripeRef,
    source: "website",
  };
}

const RETRY_BACKOFF_MS = [150, 400] as const;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export type EnrollmentPostResult =
  | { ok: true }
  | { ok: false; detail: string };

export async function postPlatformEnrollment(
  body: PlatformEnrollmentWireBody,
  fetchImpl: typeof fetch = fetch
): Promise<EnrollmentPostResult> {
  if (!platformConfigured()) {
    return { ok: false, detail: "not_configured" };
  }
  const url = `${commandCenterBaseUrl()}/api/platform/v1/enrollments`;
  let lastDetail = "unreachable";

  for (let attempt = 0; attempt <= RETRY_BACKOFF_MS.length; attempt++) {
    if (attempt > 0) {
      await sleep(RETRY_BACKOFF_MS[attempt - 1]!);
    }
    try {
      const response = await fetchImpl(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-platform-secret": platformApiSecret(),
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(20_000),
      });
      if (response.ok) {
        return { ok: true };
      }
      let detail = `HTTP ${response.status}`;
      try {
        const parsed = (await response.json()) as { error?: string };
        if (parsed?.error?.trim()) detail = parsed.error.trim();
      } catch {
        // ignore parse errors
      }
      lastDetail = detail;
    } catch {
      lastDetail = "unreachable";
    }
  }

  return { ok: false, detail: lastDetail };
}

export async function runCommandCenterEnrollmentSync(
  store: ConsultStore,
  record: ConsultRecord,
  fetchImpl: typeof fetch = fetch
): Promise<void> {
  if (!platformConfigured()) {
    console.info("Command Center enrollment sync skipped: platform is not configured.");
    return;
  }

  const body = buildPlatformEnrollmentBody(record);
  if (!body) {
    console.info(
      `Command Center enrollment sync skipped for ${record.assessmentId}: missing stripe session or email.`
    );
    return;
  }

  await store.saveCommandCenterSync(record.assessmentId, {
    commandCenterSyncStatus: "pending",
    commandCenterSyncError: null,
  });

  const result = await postPlatformEnrollment(body, fetchImpl);
  if (result.ok) {
    await store.saveCommandCenterSync(record.assessmentId, {
      commandCenterSyncStatus: "sent",
      commandCenterSyncError: null,
    });
    return;
  }

  console.info(
    `Command Center enrollment sync failed for ${record.assessmentId} (${result.detail}).`
  );
  await store.saveCommandCenterSync(record.assessmentId, {
    commandCenterSyncStatus: "failed",
    commandCenterSyncError: result.detail,
  });
}

export function scheduleCommandCenterEnrollmentSync(store: ConsultStore, record: ConsultRecord): void {
  void runCommandCenterEnrollmentSync(store, record).catch((error) => {
    console.info("Command Center enrollment sync task failed.");
    console.info(error instanceof Error ? error.name : "Error");
  });
}