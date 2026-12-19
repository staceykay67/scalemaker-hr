import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import type { AssessmentLeadInput } from "@/lib/form-payloads";
import { consultStoreUsesMemory } from "@/lib/consult-store";
import { PG_POOL_OPTIONS } from "@/lib/pg-pool";

export type AssessmentSubmissionSource = "website" | "referral";

export type AssessmentSubmissionRecord = {
  submissionId: string;
  payload: AssessmentLeadInput;
  businessName: string;
  workEmail: string;
  source: AssessmentSubmissionSource;
  completedAt: string | null;
  createdAt: string;
  lastContactAt: string;
};

export interface AssessmentSubmissionsStore {
  upsertFromLead(lead: AssessmentLeadInput, source?: AssessmentSubmissionSource): Promise<string>;
  getBySubmissionId(submissionId: string): Promise<AssessmentSubmissionRecord | null>;
}

function parseCompletedAt(value: string | null | undefined): Date | null {
  if (!value?.trim()) return null;
  const parsed = Date.parse(value);
  if (Number.isNaN(parsed)) return null;
  return new Date(parsed);
}

function submissionIdForLead(lead: AssessmentLeadInput): string {
  const fromLead = lead.submissionId?.trim();
  if (fromLead) return fromLead.slice(0, 80);
  return randomUUID();
}

function normalizeSource(source?: AssessmentSubmissionSource): AssessmentSubmissionSource {
  return source === "referral" ? "referral" : "website";
}

type SubmissionRow = {
  submission_id: string;
  payload: AssessmentLeadInput;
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
    source: row.source === "referral" ? "referral" : "website",
    completedAt: iso(row.completed_at),
    createdAt: iso(row.created_at) ?? new Date().toISOString(),
    lastContactAt: iso(row.last_contact_at) ?? new Date().toISOString(),
  };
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
    const completedAt =
      parseCompletedAt(lead.completedAt ?? undefined)?.toISOString() ??
      existing?.completedAt ??
      null;
    const record: AssessmentSubmissionRecord = {
      submissionId,
      payload: lead,
      businessName: lead.contact.businessName?.trim() ?? "",
      workEmail: lead.contact.email?.trim() ?? "",
      source: normalizeSource(source),
      completedAt,
      createdAt: existing?.createdAt ?? now,
      lastContactAt: now,
    };
    this.byId.set(submissionId, record);
    return submissionId;
  }

  async getBySubmissionId(submissionId: string): Promise<AssessmentSubmissionRecord | null> {
    const trimmed = submissionId.trim().slice(0, 80);
    if (!trimmed) return null;
    return this.byId.get(trimmed) ?? null;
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
    const completedAt = parseCompletedAt(lead.completedAt ?? undefined);
    const result = await this.pool.query<SubmissionRow>(
      `INSERT INTO assessment_submissions (
         submission_id, payload, business_name, work_email, source, completed_at
       )
       VALUES ($1, $2::jsonb, $3, $4, $5, $6::timestamptz)
       ON CONFLICT (submission_id) DO UPDATE SET
         payload = EXCLUDED.payload,
         business_name = EXCLUDED.business_name,
         work_email = EXCLUDED.work_email,
         source = EXCLUDED.source,
         completed_at = COALESCE(EXCLUDED.completed_at, assessment_submissions.completed_at),
         last_contact_at = now()
       RETURNING *`,
      [
        submissionId,
        JSON.stringify(lead),
        lead.contact.businessName?.trim() ?? "",
        lead.contact.email?.trim() ?? "",
        normalizeSource(source),
        completedAt,
      ]
    );
    return mapRow(result.rows[0]).submissionId;
  }

  async getBySubmissionId(submissionId: string): Promise<AssessmentSubmissionRecord | null> {
    const trimmed = submissionId.trim().slice(0, 80);
    if (!trimmed) return null;
    const result = await this.pool.query<SubmissionRow>(
      "SELECT * FROM assessment_submissions WHERE submission_id = $1",
      [trimmed]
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

export async function readAssessmentSubmission(
  submissionId: string
): Promise<AssessmentSubmissionRecord | null> {
  return activeStore().getBySubmissionId(submissionId);
}