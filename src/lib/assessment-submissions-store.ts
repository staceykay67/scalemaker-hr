import { randomUUID } from "node:crypto";
import { after } from "next/server";
import { Pool } from "pg";
import type { AssessmentLeadInput } from "@/lib/form-payloads";
import { consultStoreUsesMemory } from "@/lib/consult-store";
import { PG_POOL_OPTIONS } from "@/lib/pg-pool";
import type { StoredPriorities } from "@/lib/results-record";
import type { SystemsAnswers } from "@/lib/systems-data";

export type AssessmentSubmissionSource = "website" | "referral" | "consultant_hosted";

export type AssessmentSubmissionResultsPayload = {
  priorities?: StoredPriorities;
  systems?: SystemsAnswers | null;
};

export type AssessmentSubmissionPayload = AssessmentLeadInput & {
  results?: AssessmentSubmissionResultsPayload;
};

export type AssessmentSubmissionRecord = {
  submissionId: string;
  payload: AssessmentSubmissionPayload;
  businessName: string;
  workEmail: string;
  source: AssessmentSubmissionSource;
  completedAt: string | null;
  createdAt: string;
  lastContactAt: string;
};

export type AssessmentSubmissionResultsPatch = {
  priorities?: StoredPriorities;
  systems?: SystemsAnswers | null;
};

export interface AssessmentSubmissionsStore {
  upsertFromLead(lead: AssessmentLeadInput, source?: AssessmentSubmissionSource): Promise<string>;
  mergeResults(
    submissionId: string,
    patch: AssessmentSubmissionResultsPatch,
    source?: AssessmentSubmissionSource
  ): Promise<string>;
  getBySubmissionId(submissionId: string): Promise<AssessmentSubmissionRecord | null>;
  getLatestByWorkEmail(workEmail: string): Promise<AssessmentSubmissionRecord | null>;
}

function emptyContact(): AssessmentLeadInput["contact"] {
  return {
    firstName: "",
    lastName: "",
    businessName: "",
    email: "",
    phone: "",
    issue: "",
    schedule: "",
  };
}

function parseCompletedAt(value: string | null | undefined): Date | null {
  if (!value?.trim()) return null;
  const parsed = Date.parse(value);
  if (Number.isNaN(parsed)) return null;
  return new Date(parsed);
}

function normalizeSubmissionId(submissionId: string): string {
  return submissionId.trim().slice(0, 80);
}

function submissionIdForLead(lead: AssessmentLeadInput): string {
  const fromLead = lead.submissionId?.trim();
  if (fromLead) return fromLead.slice(0, 80);
  return randomUUID();
}

function normalizeSource(source?: AssessmentSubmissionSource): AssessmentSubmissionSource {
  if (source === "referral") return "referral";
  if (source === "consultant_hosted") return "consultant_hosted";
  return "website";
}

export function mergeAssessmentSubmissionSource(
  existing: AssessmentSubmissionSource | undefined,
  incoming: AssessmentSubmissionSource | undefined
): AssessmentSubmissionSource {
  if (existing === "referral" || incoming === "referral") return "referral";
  if (existing === "consultant_hosted" || incoming === "consultant_hosted") {
    return "consultant_hosted";
  }
  return existing ?? incoming ?? "website";
}

function mergeResultsIntoPayload(
  existing: AssessmentSubmissionPayload | null,
  submissionId: string,
  patch: AssessmentSubmissionResultsPatch
): AssessmentSubmissionPayload {
  const base: AssessmentSubmissionPayload =
    existing ??
    ({
      contact: emptyContact(),
      submissionId,
    } as AssessmentSubmissionPayload);
  return {
    ...base,
    submissionId: base.submissionId ?? submissionId,
    results: {
      ...(base.results ?? {}),
      ...(patch.priorities ? { priorities: patch.priorities } : {}),
      ...(patch.systems !== undefined ? { systems: patch.systems } : {}),
    },
  };
}

function contactFieldsFromPayload(payload: AssessmentSubmissionPayload) {
  return {
    businessName: payload.contact.businessName?.trim() ?? "",
    workEmail: payload.contact.email?.trim() ?? "",
  };
}

type SubmissionRow = {
  submission_id: string;
  payload: AssessmentSubmissionPayload;
  business_name: string;
  work_email: string;
  source: AssessmentSubmissionSource;
  completed_at: Date | string | null;
  created_at: Date | string;
  last_contact_at: Date | string;
};

function iso(value: Date | string | null | undefined): string | null {
  if (value == null) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function mapRow(row: SubmissionRow): AssessmentSubmissionRecord {
  return {
    submissionId: row.submission_id,
    payload: row.payload,
    businessName: row.business_name ?? "",
    workEmail: row.work_email ?? "",
    source:
      row.source === "referral"
        ? "referral"
        : row.source === "consultant_hosted"
          ? "consultant_hosted"
          : "website",
    completedAt: iso(row.completed_at),
    createdAt: iso(row.created_at) ?? new Date().toISOString(),
    lastContactAt: iso(row.last_contact_at) ?? new Date().toISOString(),
  };
}

function leadAsPayload(lead: AssessmentLeadInput): AssessmentSubmissionPayload {
  return { ...lead };
}

class MemoryAssessmentSubmissionsStore implements AssessmentSubmissionsStore {
  private byId = new Map<string, AssessmentSubmissionRecord>();

  async upsertFromLead(
    lead: AssessmentLeadInput,
    source?: AssessmentSubmissionSource
  ): Promise<string> {
    const submissionId = submissionIdForLead(lead);
    const now = new Date().toISOString();
    const existing = this.byId.get(submissionId);
    const payload = leadAsPayload(lead);
    const completedAt =
      parseCompletedAt(lead.completedAt ?? undefined)?.toISOString() ??
      existing?.completedAt ??
      null;
    const contact = contactFieldsFromPayload(payload);
    const record: AssessmentSubmissionRecord = {
      submissionId,
      payload: existing?.payload?.results
        ? { ...payload, results: existing.payload.results }
        : payload,
      businessName: contact.businessName || existing?.businessName || "",
      workEmail: contact.workEmail || existing?.workEmail || "",
      source: mergeAssessmentSubmissionSource(existing?.source, normalizeSource(source)),
      completedAt,
      createdAt: existing?.createdAt ?? now,
      lastContactAt: now,
    };
    this.byId.set(submissionId, record);
    return submissionId;
  }

  async mergeResults(
    submissionId: string,
    patch: AssessmentSubmissionResultsPatch,
    source?: AssessmentSubmissionSource
  ): Promise<string> {
    const id = normalizeSubmissionId(submissionId);
    if (!id) throw new Error("submission id required");
    const now = new Date().toISOString();
    const existing = this.byId.get(id);
    const payload = mergeResultsIntoPayload(existing?.payload ?? null, id, patch);
    const contact = contactFieldsFromPayload(payload);
    const record: AssessmentSubmissionRecord = {
      submissionId: id,
      payload,
      businessName: contact.businessName || existing?.businessName || "",
      workEmail: contact.workEmail || existing?.workEmail || "",
      source: mergeAssessmentSubmissionSource(existing?.source, normalizeSource(source)),
      completedAt: existing?.completedAt ?? null,
      createdAt: existing?.createdAt ?? now,
      lastContactAt: now,
    };
    this.byId.set(id, record);
    return id;
  }

  async getBySubmissionId(submissionId: string): Promise<AssessmentSubmissionRecord | null> {
    const trimmed = normalizeSubmissionId(submissionId);
    if (!trimmed) return null;
    return this.byId.get(trimmed) ?? null;
  }

  async getLatestByWorkEmail(workEmail: string): Promise<AssessmentSubmissionRecord | null> {
    const needle = workEmail.trim().toLowerCase();
    if (!needle) return null;
    let best: AssessmentSubmissionRecord | null = null;
    for (const row of this.byId.values()) {
      if (row.workEmail.trim().toLowerCase() !== needle) continue;
      if (!best || row.lastContactAt > best.lastContactAt) best = row;
    }
    return best;
  }
}

class PostgresAssessmentSubmissionsStore implements AssessmentSubmissionsStore {
  private pool: Pool;

  constructor(connectionString: string) {
    this.pool = new Pool({ connectionString, ...PG_POOL_OPTIONS });
  }

  async upsertFromLead(
    lead: AssessmentLeadInput,
    source?: AssessmentSubmissionSource
  ): Promise<string> {
    const submissionId = submissionIdForLead(lead);
    const payload = leadAsPayload(lead);
    const contact = contactFieldsFromPayload(payload);
    const completedAt = parseCompletedAt(lead.completedAt ?? undefined);
    const sourceNorm = normalizeSource(source);
    const result = await this.pool.query<SubmissionRow>(
      `INSERT INTO assessment_submissions (
         submission_id, payload, business_name, work_email, source, completed_at
       )
       VALUES ($1, $2::jsonb, $3, $4, $5, $6::timestamptz)
       ON CONFLICT (submission_id) DO UPDATE SET
         payload = CASE
           WHEN assessment_submissions.payload ? 'results' THEN
             EXCLUDED.payload || jsonb_build_object('results', assessment_submissions.payload -> 'results')
           ELSE EXCLUDED.payload
         END,
         business_name = CASE
           WHEN EXCLUDED.business_name <> '' THEN EXCLUDED.business_name
           ELSE assessment_submissions.business_name
         END,
         work_email = CASE
           WHEN EXCLUDED.work_email <> '' THEN EXCLUDED.work_email
           ELSE assessment_submissions.work_email
         END,
         source = CASE
           WHEN assessment_submissions.source = 'referral' THEN 'referral'
           WHEN EXCLUDED.source = 'referral' THEN 'referral'
           ELSE EXCLUDED.source
         END,
         completed_at = COALESCE(assessment_submissions.completed_at, EXCLUDED.completed_at),
         last_contact_at = now()
       RETURNING *`,
      [
        submissionId,
        JSON.stringify(payload),
        contact.businessName,
        contact.workEmail,
        sourceNorm,
        completedAt,
      ]
    );
    return mapRow(result.rows[0]).submissionId;
  }

  async mergeResults(
    submissionId: string,
    patch: AssessmentSubmissionResultsPatch,
    _source?: AssessmentSubmissionSource
  ): Promise<string> {
    void _source;
    const id = normalizeSubmissionId(submissionId);
    if (!id) throw new Error("submission id required");
    const incomingResults: AssessmentSubmissionResultsPayload = {};
    if (patch.priorities) incomingResults.priorities = patch.priorities;
    if (patch.systems !== undefined) incomingResults.systems = patch.systems;
    const insertPayload: AssessmentSubmissionPayload = {
      contact: emptyContact(),
      submissionId: id,
      results: incomingResults,
    };
    const result = await this.pool.query<SubmissionRow>(
      `INSERT INTO assessment_submissions (
         submission_id, payload, business_name, work_email, source, completed_at
       )
       VALUES ($1, $2::jsonb, '', '', 'website', NULL)
       ON CONFLICT (submission_id) DO UPDATE SET
         payload = jsonb_set(
           COALESCE(assessment_submissions.payload, '{}'::jsonb),
           '{results}',
           (COALESCE(assessment_submissions.payload -> 'results', '{}'::jsonb))
             || (EXCLUDED.payload -> 'results'),
           true
         ),
         business_name = assessment_submissions.business_name,
         work_email = assessment_submissions.work_email,
         completed_at = assessment_submissions.completed_at,
         source = assessment_submissions.source,
         last_contact_at = now()
       RETURNING *`,
      [id, JSON.stringify(insertPayload)]
    );
    return mapRow(result.rows[0]).submissionId;
  }

  async getBySubmissionId(submissionId: string): Promise<AssessmentSubmissionRecord | null> {
    const trimmed = normalizeSubmissionId(submissionId);
    if (!trimmed) return null;
    const result = await this.pool.query<SubmissionRow>(
      "SELECT * FROM assessment_submissions WHERE submission_id = $1",
      [trimmed]
    );
    return result.rows[0] ? mapRow(result.rows[0]) : null;
  }

  async getLatestByWorkEmail(workEmail: string): Promise<AssessmentSubmissionRecord | null> {
    const needle = workEmail.trim().toLowerCase();
    if (!needle) return null;
    const result = await this.pool.query<SubmissionRow>(
      `SELECT * FROM assessment_submissions
       WHERE lower(trim(work_email)) = $1
       ORDER BY last_contact_at DESC
       LIMIT 1`,
      [needle]
    );
    return result.rows[0] ? mapRow(result.rows[0]) : null;
  }
}

let memoryStore: MemoryAssessmentSubmissionsStore | null = null;
let postgresStore: PostgresAssessmentSubmissionsStore | null = null;
let testStoreOverride: AssessmentSubmissionsStore | null = null;

function activeStore(): AssessmentSubmissionsStore {
  if (testStoreOverride) return testStoreOverride;
  return getAssessmentSubmissionsStore();
}

export function getAssessmentSubmissionsStore(): AssessmentSubmissionsStore {
  if (consultStoreUsesMemory()) {
    if (!memoryStore) memoryStore = new MemoryAssessmentSubmissionsStore();
    return memoryStore;
  }
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set.");
  }
  if (!postgresStore) {
    postgresStore = new PostgresAssessmentSubmissionsStore(connectionString);
  }
  return postgresStore;
}

export function resetAssessmentSubmissionsStoreForTests() {
  memoryStore = new MemoryAssessmentSubmissionsStore();
  postgresStore = null;
  testStoreOverride = null;
}

/** Replace the store instance for unit tests (pass null to clear). */
export function setAssessmentSubmissionsStoreForTests(store: AssessmentSubmissionsStore | null) {
  testStoreOverride = store;
  if (!store) {
    memoryStore = new MemoryAssessmentSubmissionsStore();
  }
}

function scheduleBackground(task: () => Promise<void>): void {
  try {
    after(task);
  } catch {
    void task();
  }
}

/** Persist assessment lead answers after Formspree; never throws. Logs without PII on failure. */
export async function saveAssessmentSubmission(
  lead: AssessmentLeadInput,
  options?: { source?: AssessmentSubmissionSource }
): Promise<void> {
  try {
    await activeStore().upsertFromLead(lead, options?.source);
  } catch (error) {
    const kind = error instanceof Error ? error.name : typeof error;
    console.warn("assessment submission store failed", kind);
  }
}

export function scheduleAssessmentSubmissionSave(
  lead: AssessmentLeadInput,
  options?: { source?: AssessmentSubmissionSource }
): void {
  scheduleBackground(() => saveAssessmentSubmission(lead, options));
}

/** Merge results-page priorities/systems into the submission row; never throws. */
export async function saveAssessmentSubmissionResults(
  submissionId: string,
  patch: AssessmentSubmissionResultsPatch,
  options?: { source?: AssessmentSubmissionSource }
): Promise<void> {
  try {
    await activeStore().mergeResults(submissionId, patch, options?.source);
  } catch (error) {
    const kind = error instanceof Error ? error.name : typeof error;
    console.warn("assessment submission results store failed", kind);
  }
}

export function scheduleAssessmentSubmissionResultsSave(
  submissionId: string,
  patch: AssessmentSubmissionResultsPatch,
  options?: { source?: AssessmentSubmissionSource }
): void {
  scheduleBackground(() => saveAssessmentSubmissionResults(submissionId, patch, options));
}

export async function readAssessmentSubmission(
  submissionId: string
): Promise<AssessmentSubmissionRecord | null> {
  return activeStore().getBySubmissionId(submissionId);
}

export async function readLatestAssessmentSubmissionByWorkEmail(
  workEmail: string
): Promise<AssessmentSubmissionRecord | null> {
  return activeStore().getLatestByWorkEmail(workEmail);
}