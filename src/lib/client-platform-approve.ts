import type { AssessmentSubmissionPayload, AssessmentSubmissionRecord } from "@/lib/assessment-submissions-store";
import {
  mergeAssessmentSubmissionSource,
  readAssessmentSubmission,
  readLatestAssessmentSubmissionByWorkEmail,
  type AssessmentSubmissionSource,
} from "@/lib/assessment-submissions-store";
import type { ConsultRecord } from "@/lib/consult-store";
import { getConsultStore } from "@/lib/consult-store";
import type { IntakeAnswers } from "@/lib/consult-intake";

export type ClientApproveInput = {
  assessmentId?: string;
  workEmail?: string;
  companyName?: string;
  source?: AssessmentSubmissionSource;
};

export type ClientApproveResult =
  | {
      ok: true;
      platformId: string | null;
      companyId: string | null;
      status: "created" | "pending";
      prefilledFields: string[];
      message?: string;
    }
  | {
      ok: false;
      error: string;
      status?: number;
    };

export type PlatformProfileCreateBody = {
  idempotencyKey: string;
  source: AssessmentSubmissionSource;
  companyName: string;
  workEmail: string;
  websiteAssessmentId: string | null;
  consultAssessmentId: string | null;
  assessmentSubmissionId: string | null;
  industry: string;
  statesLocations: string;
  headcounts: {
    fullTime: string;
    partTime: string;
    seasonal: string;
    contractors: string;
  };
  intake: IntakeAnswers | null;
  assessment: AssessmentSubmissionPayload | null;
  multiCompany: AssessmentSubmissionPayload["multiCompany"];
};

export type PlatformProfileCreateResponse = {
  ok?: boolean;
  platformId?: string;
  companyId?: string;
  prefilledFields?: string[];
  error?: string;
};

function commandCenterBaseUrl(): string {
  return process.env.COMMAND_CENTER_BASE_URL?.trim().replace(/\/$/, "") ?? "";
}

function platformApiSecret(): string {
  return process.env.PLATFORM_API_SECRET?.trim() ?? "";
}

function platformConfigured(): boolean {
  return Boolean(commandCenterBaseUrl() && platformApiSecret());
}

function resolveCompanyName(
  consult: ConsultRecord | null,
  submission: AssessmentSubmissionRecord | null,
  override?: string
): string {
  const fromOverride = override?.trim();
  if (fromOverride) return fromOverride;
  const fromIntake = consult?.intake?.legalName?.trim();
  if (fromIntake) return fromIntake;
  const fromSubmission =
    submission?.businessName?.trim() || submission?.payload.contact?.businessName?.trim();
  if (fromSubmission) return fromSubmission;
  return consult?.customerName?.trim() || "";
}

function resolveWorkEmail(
  consult: ConsultRecord | null,
  submission: AssessmentSubmissionRecord | null
): string {
  return (
    consult?.email?.trim() ||
    submission?.workEmail?.trim() ||
    submission?.payload.contact?.email?.trim() ||
    ""
  );
}

function headcountsFromIntake(intake: IntakeAnswers | null | undefined): PlatformProfileCreateBody["headcounts"] {
  return {
    fullTime: intake?.headcountFullTime?.trim() ?? "",
    partTime: intake?.headcountPartTime?.trim() ?? "",
    seasonal: intake?.headcountSeasonal?.trim() ?? "",
    contractors: intake?.headcountContractors?.trim() ?? "",
  };
}

export function buildPlatformProfilePayload(input: {
  consult: ConsultRecord | null;
  submission: AssessmentSubmissionRecord | null;
  companyNameOverride?: string;
  source?: AssessmentSubmissionSource;
}): { body: PlatformProfileCreateBody; prefilledFields: string[] } {
  const { consult, submission } = input;
  const companyName = resolveCompanyName(consult, submission, input.companyNameOverride);
  const workEmail = resolveWorkEmail(consult, submission);
  const idempotencyKey =
    consult?.assessmentId?.trim() || submission?.submissionId?.trim() || workEmail.trim();
  const source = mergeAssessmentSubmissionSource(
    submission?.source,
    input.source === "referral" ? "referral" : input.source
  );
  const intake = consult?.intake ?? null;
  const assessmentPayload = submission?.payload ?? null;
  const prefilledFields: string[] = [];
  if (companyName) prefilledFields.push("companyName");
  if (workEmail) prefilledFields.push("workEmail");
  if (intake?.industry?.trim()) prefilledFields.push("industry");
  if (intake?.statesLocations?.trim()) prefilledFields.push("statesLocations");
  if (
    intake?.headcountFullTime?.trim() ||
    intake?.headcountPartTime?.trim() ||
    intake?.headcountSeasonal?.trim() ||
    intake?.headcountContractors?.trim()
  ) {
    prefilledFields.push("headcounts");
  }
  if (intake) prefilledFields.push("intake");
  if (assessmentPayload) prefilledFields.push("assessment");
  if (assessmentPayload?.multiCompany) prefilledFields.push("multiCompany");
  if (assessmentPayload?.results) prefilledFields.push("assessment.results");

  const body: PlatformProfileCreateBody = {
    idempotencyKey,
    source,
    companyName,
    workEmail,
    websiteAssessmentId: submission?.submissionId ?? consult?.assessmentId ?? null,
    consultAssessmentId: consult?.assessmentId ?? null,
    assessmentSubmissionId: submission?.submissionId ?? null,
    industry: intake?.industry?.trim() ?? "",
    statesLocations: intake?.statesLocations?.trim() ?? "",
    headcounts: headcountsFromIntake(intake),
    intake,
    assessment: assessmentPayload,
    multiCompany: assessmentPayload?.multiCompany ?? null,
  };
  return { body, prefilledFields };
}

export async function postPlatformProfile(
  body: PlatformProfileCreateBody
): Promise<
  | { ok: true; platformId: string; companyId: string; prefilledFields: string[] }
  | { ok: false; reason: "not_configured" | "unreachable" | "rejected"; detail?: string }
> {
  if (!platformConfigured()) {
    return { ok: false, reason: "not_configured" };
  }
  const url = `${commandCenterBaseUrl()}/api/platform/v1/profiles`;
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-platform-secret": platformApiSecret(),
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20_000),
    });
    let parsed: PlatformProfileCreateResponse | null = null;
    try {
      parsed = (await response.json()) as PlatformProfileCreateResponse;
    } catch {
      parsed = null;
    }
    if (!response.ok) {
      return {
        ok: false,
        reason: "rejected",
        detail: parsed?.error ?? `HTTP ${response.status}`,
      };
    }
    const platformId = parsed?.platformId?.trim();
    const companyId = parsed?.companyId?.trim();
    if (!platformId || !companyId) {
      return { ok: false, reason: "rejected", detail: "Platform response missing platformId or companyId." };
    }
    return {
      ok: true,
      platformId,
      companyId,
      prefilledFields: parsed?.prefilledFields ?? [],
    };
  } catch {
    return { ok: false, reason: "unreachable" };
  }
}

async function resolveConsultAndSubmission(
  input: ClientApproveInput
): Promise<
  | { ok: true; consult: ConsultRecord; submission: AssessmentSubmissionRecord | null }
  | { ok: false; error: string; status: number }
> {
  const store = getConsultStore();
  const assessmentId = input.assessmentId?.trim();
  const workEmail = input.workEmail?.trim();

  if (!assessmentId && !workEmail) {
    return { ok: false, error: "assessmentId or workEmail is required.", status: 400 };
  }

  let consult: ConsultRecord | null = null;
  if (assessmentId) {
    consult = await store.getByAssessmentId(assessmentId);
  } else if (workEmail) {
    consult = await store.getLatestByWorkEmail(workEmail);
  }

  if (!consult) {
    return { ok: false, error: "Consult not found for this lead.", status: 404 };
  }

  let submission: AssessmentSubmissionRecord | null = null;
  const submissionKey = assessmentId ?? consult.assessmentId;
  if (submissionKey) {
    submission = await readAssessmentSubmission(submissionKey);
  }
  if (!submission && workEmail) {
    submission = await readLatestAssessmentSubmissionByWorkEmail(workEmail);
  }
  if (!submission && consult.email) {
    submission = await readLatestAssessmentSubmissionByWorkEmail(consult.email);
  }

  return { ok: true, consult, submission };
}

function mapStoredStatus(record: ConsultRecord): ClientApproveResult {
  const platformId = record.platformId;
  const created = record.platformSyncStatus === "created" && Boolean(platformId);
  return {
    ok: true,
    platformId,
    companyId: null,
    status: created ? "created" : "pending",
    prefilledFields: [],
    message: created
      ? undefined
      : record.platformSyncError ??
        "Platform profile is pending. Approve again after Command Center is reachable.",
  };
}

export async function approveClientAsAdmin(input: ClientApproveInput): Promise<ClientApproveResult> {
  const resolved = await resolveConsultAndSubmission(input);
  if (!resolved.ok) {
    return { ok: false, error: resolved.error, status: resolved.status };
  }
  const { consult, submission } = resolved;

  if (consult.platformSyncStatus === "created" && consult.platformId) {
    return {
      ok: true,
      platformId: consult.platformId,
      companyId: null,
      status: "created",
      prefilledFields: [],
    };
  }

  const { body, prefilledFields: localPrefilled } = buildPlatformProfilePayload({
    consult,
    submission,
    companyNameOverride: input.companyName,
    source: input.source,
  });

  if (!body.companyName.trim()) {
    return {
      ok: false,
      error: "Company name is required (from intake, assessment, or companyName).",
      status: 400,
    };
  }
  if (!body.workEmail.trim()) {
    return { ok: false, error: "Work email is required on the consult or assessment.", status: 400 };
  }

  const platformResult = await postPlatformProfile(body);
  const store = getConsultStore();

  if (!platformResult.ok) {
    const pendingMessage =
      platformResult.reason === "not_configured"
        ? "Command Center is not configured (COMMAND_CENTER_BASE_URL / PLATFORM_API_SECRET). We saved this approval as pending; run Approve again when configured."
        : platformResult.reason === "unreachable"
          ? "Command Center is unreachable. We saved this approval as pending; run Approve again to retry."
          : platformResult.detail
            ? `Command Center rejected the profile (${platformResult.detail}). We saved this approval as pending; fix and run Approve again.`
            : "Platform sync failed. We saved this approval as pending; run Approve again to retry.";

    await store.savePlatformSync(consult.assessmentId, {
      platformSyncStatus: "pending",
      platformSyncError: pendingMessage,
    });

    return {
      ok: true,
      platformId: consult.platformId,
      companyId: null,
      status: "pending",
      prefilledFields: localPrefilled,
      message: pendingMessage,
    };
  }

  const now = new Date().toISOString();
  await store.savePlatformSync(consult.assessmentId, {
    platformId: platformResult.platformId,
    approvedAt: now,
    platformSyncStatus: "created",
    platformSyncError: null,
  });

  const mergedPrefilled = Array.from(
    new Set([...localPrefilled, ...platformResult.prefilledFields])
  );

  return {
    ok: true,
    platformId: platformResult.platformId,
    companyId: platformResult.companyId,
    status: "created",
    prefilledFields: mergedPrefilled,
  };
}

export async function readClientApproveStatus(
  input: ClientApproveInput
): Promise<ClientApproveResult> {
  const resolved = await resolveConsultAndSubmission(input);
  if (!resolved.ok) {
    return { ok: false, error: resolved.error, status: resolved.status };
  }
  return mapStoredStatus(resolved.consult);
}