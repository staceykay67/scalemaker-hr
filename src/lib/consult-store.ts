import { Pool, type PoolClient } from "pg";
import { newIntakeResumeToken } from "@/lib/consult-resume-token";
import { PG_POOL_OPTIONS } from "@/lib/pg-pool";
import type { IntakeAnswers } from "@/lib/consult-intake";

export type ConsultRecord = {
  assessmentId: string;
  email: string;
  customerName: string;
  groupId: string | null;
  companyAreasEncoded: string | null;
  stripeSessionId: string | null;
  paidAt: string | null;
  bookingClickedAt: string | null;
  bookedAt: string | null;
  bookingStart: string | null;
  bookingEventId: string | null;
  prepEventId: string | null;
  intake: IntakeAnswers | null;
  intakeCompleteAt: string | null;
  intakeResumeToken: string | null;
  intakeReminder72hSentAt: string | null;
  intakeReminder24hSentAt: string | null;
  planGoogleDocId: string | null;
  websiteUnreadableUrl: string | null;
  websiteUnreadableReason: string | null;
  selectedAreas: string[];
  amountCents: number | null;
  platformId: string | null;
  approvedAt: string | null;
  platformSyncStatus: string | null;
  platformSyncError: string | null;
  commandCenterSyncStatus: string | null;
  commandCenterSyncError: string | null;
  createdAt: string;
  updatedAt: string;
};

export type PendingConsult = {
  assessmentId: string;
  email: string;
  customerName: string;
  stripeSessionId: string;
  selectedAreas: string[];
  amountCents: number;
};

export type PaidConsult = {
  assessmentId: string;
  email: string;
  customerName: string;
  stripeSessionId: string;
  groupId?: string | null;
  companyAreasEncoded?: string | null;
  selectedAreas?: string[];
  amountCents?: number | null;
};

export interface ConsultStore {
  upsertPending(input: PendingConsult): Promise<ConsultRecord>;
  markPaid(input: PaidConsult): Promise<{ record: ConsultRecord; alreadyPaid: boolean }>;
  getByAssessmentId(assessmentId: string): Promise<ConsultRecord | null>;
  getBySessionId(stripeSessionId: string): Promise<ConsultRecord | null>;
  markBookingClicked(assessmentId: string): Promise<ConsultRecord | null>;
  bookConsult(input: {
    assessmentId: string;
    bookingStart: string;
    bookingEventId: string;
    prepEventId?: string | null;
  }): Promise<{ record: ConsultRecord | null; booked: boolean }>;
  savePrepEventId(assessmentId: string, prepEventId: string | null): Promise<ConsultRecord | null>;
  updateBookingStart(assessmentId: string, bookingStart: string): Promise<ConsultRecord | null>;
  listBookedWithCalendarEvent(): Promise<ConsultRecord[]>;
  saveIntake(
    assessmentId: string,
    intake: IntakeAnswers,
    options?: { markComplete?: boolean }
  ): Promise<ConsultRecord | null>;
  ensureResumeToken(assessmentId: string): Promise<ConsultRecord | null>;
  getByResumeToken(token: string): Promise<ConsultRecord | null>;
  listBookedIncompleteIntake(): Promise<ConsultRecord[]>;
  markIntakeReminderSent(
    assessmentId: string,
    kind: "72h" | "24h"
  ): Promise<ConsultRecord | null>;
  savePlanGoogleDocId(assessmentId: string, planGoogleDocId: string): Promise<ConsultRecord | null>;
  saveWebsiteUnreadable(
    assessmentId: string,
    input: { url: string; reason: string } | null
  ): Promise<ConsultRecord | null>;
  getLatestByWorkEmail(workEmail: string): Promise<ConsultRecord | null>;
  savePlatformSync(
    assessmentId: string,
    input: {
      platformId?: string | null;
      approvedAt?: string | null;
      platformSyncStatus: string;
      platformSyncError?: string | null;
    }
  ): Promise<ConsultRecord | null>;
  saveCommandCenterSync(
    assessmentId: string,
    input: {
      commandCenterSyncStatus: string;
      commandCenterSyncError?: string | null;
    }
  ): Promise<ConsultRecord | null>;
}

type MemoryRow = ConsultRecord;

function intakeMeta(existing?: Partial<ConsultRecord>) {
  return {
    intakeCompleteAt: existing?.intakeCompleteAt ?? null,
    intakeResumeToken: existing?.intakeResumeToken ?? null,
    intakeReminder72hSentAt: existing?.intakeReminder72hSentAt ?? null,
    intakeReminder24hSentAt: existing?.intakeReminder24hSentAt ?? null,
    planGoogleDocId: existing?.planGoogleDocId ?? null,
    prepEventId: existing?.prepEventId ?? null,
    websiteUnreadableUrl: existing?.websiteUnreadableUrl ?? null,
    websiteUnreadableReason: existing?.websiteUnreadableReason ?? null,
  };
}

function platformMeta(existing?: Partial<ConsultRecord>) {
  return {
    platformId: existing?.platformId ?? null,
    approvedAt: existing?.approvedAt ?? null,
    platformSyncStatus: existing?.platformSyncStatus ?? null,
    platformSyncError: existing?.platformSyncError ?? null,
  };
}

function commandCenterMeta(existing?: Partial<ConsultRecord>) {
  return {
    commandCenterSyncStatus: existing?.commandCenterSyncStatus ?? null,
    commandCenterSyncError: existing?.commandCenterSyncError ?? null,
  };
}

function normalizeWorkEmail(email: string): string {
  return email.trim().toLowerCase();
}

export class MemoryConsultStore implements ConsultStore {
  private byAssessment = new Map<string, MemoryRow>();
  private bySession = new Map<string, MemoryRow>();

  async upsertPending(input: PendingConsult): Promise<ConsultRecord> {
    const now = new Date().toISOString();
    const existing = this.byAssessment.get(input.assessmentId);
    const record: ConsultRecord = {
      assessmentId: input.assessmentId,
      email: input.email,
      customerName: input.customerName || existing?.customerName || "",
      groupId: existing?.groupId ?? null,
      companyAreasEncoded: existing?.companyAreasEncoded ?? null,
      stripeSessionId: existing?.paidAt ? existing.stripeSessionId : input.stripeSessionId,
      paidAt: existing?.paidAt ?? null,
      bookingClickedAt: existing?.bookingClickedAt ?? null,
      bookedAt: existing?.bookedAt ?? null,
      bookingStart: existing?.bookingStart ?? null,
      bookingEventId: existing?.bookingEventId ?? null,
      intake: existing?.intake ?? null,
      ...intakeMeta(existing ?? undefined),
      ...platformMeta(existing ?? undefined),
      ...commandCenterMeta(existing ?? undefined),
      selectedAreas: existing?.paidAt ? existing.selectedAreas : input.selectedAreas,
      amountCents: existing?.paidAt ? existing.amountCents : input.amountCents,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    this.save(record);
    return record;
  }

  async markPaid(input: PaidConsult): Promise<{ record: ConsultRecord; alreadyPaid: boolean }> {
    const existing =
      this.bySession.get(input.stripeSessionId) ?? this.byAssessment.get(input.assessmentId);
    if (existing?.paidAt) {
      return { record: existing, alreadyPaid: true };
    }
    const now = new Date().toISOString();
    const record: ConsultRecord = {
      assessmentId: existing?.assessmentId ?? input.assessmentId,
      email: input.email || existing?.email || "",
      customerName: input.customerName || existing?.customerName || "",
      groupId: input.groupId?.trim() || existing?.groupId || null,
      companyAreasEncoded: input.companyAreasEncoded?.trim() || existing?.companyAreasEncoded || null,
      stripeSessionId: input.stripeSessionId,
      paidAt: now,
      bookingClickedAt: existing?.bookingClickedAt ?? null,
      bookedAt: existing?.bookedAt ?? null,
      bookingStart: existing?.bookingStart ?? null,
      bookingEventId: existing?.bookingEventId ?? null,
      intake: existing?.intake ?? null,
      ...intakeMeta(existing ?? undefined),
      ...platformMeta(existing ?? undefined),
      ...commandCenterMeta(existing ?? undefined),
      selectedAreas: input.selectedAreas?.length ? input.selectedAreas : existing?.selectedAreas ?? [],
      amountCents: input.amountCents ?? existing?.amountCents ?? null,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    this.save(record);
    return { record, alreadyPaid: false };
  }

  async getLatestByWorkEmail(workEmail: string): Promise<ConsultRecord | null> {
    const needle = normalizeWorkEmail(workEmail);
    if (!needle) return null;
    let best: ConsultRecord | null = null;
    for (const row of this.byAssessment.values()) {
      if (normalizeWorkEmail(row.email) !== needle) continue;
      if (!best || row.updatedAt > best.updatedAt) best = row;
    }
    return best;
  }

  async savePlatformSync(
    assessmentId: string,
    input: {
      platformId?: string | null;
      approvedAt?: string | null;
      platformSyncStatus: string;
      platformSyncError?: string | null;
    }
  ): Promise<ConsultRecord | null> {
    const existing = this.byAssessment.get(assessmentId);
    if (!existing) return null;
    const record: ConsultRecord = {
      ...existing,
      platformId: input.platformId !== undefined ? input.platformId : existing.platformId,
      approvedAt: input.approvedAt !== undefined ? input.approvedAt : existing.approvedAt,
      platformSyncStatus: input.platformSyncStatus,
      platformSyncError:
        input.platformSyncError !== undefined ? input.platformSyncError : existing.platformSyncError,
      updatedAt: new Date().toISOString(),
    };
    this.save(record);
    return record;
  }

  async saveCommandCenterSync(
    assessmentId: string,
    input: {
      commandCenterSyncStatus: string;
      commandCenterSyncError?: string | null;
    }
  ): Promise<ConsultRecord | null> {
    const existing = this.byAssessment.get(assessmentId);
    if (!existing) return null;
    const record: ConsultRecord = {
      ...existing,
      commandCenterSyncStatus: input.commandCenterSyncStatus,
      commandCenterSyncError:
        input.commandCenterSyncError !== undefined
          ? input.commandCenterSyncError
          : existing.commandCenterSyncError,
      updatedAt: new Date().toISOString(),
    };
    this.save(record);
    return record;
  }

  async getByAssessmentId(assessmentId: string): Promise<ConsultRecord | null> {
    return this.byAssessment.get(assessmentId) ?? null;
  }

  async getBySessionId(stripeSessionId: string): Promise<ConsultRecord | null> {
    return this.bySession.get(stripeSessionId) ?? null;
  }

  async markBookingClicked(assessmentId: string): Promise<ConsultRecord | null> {
    const existing = this.byAssessment.get(assessmentId);
    if (!existing?.paidAt) return null;
    if (existing.bookingClickedAt) return existing;
    const record = { ...existing, bookingClickedAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
    this.save(record);
    return record;
  }

  async bookConsult(input: {
    assessmentId: string;
    bookingStart: string;
    bookingEventId: string;
    prepEventId?: string | null;
  }): Promise<{ record: ConsultRecord | null; booked: boolean }> {
    const existing = this.byAssessment.get(input.assessmentId);
    if (!existing?.paidAt) return { record: null, booked: false };
    if (existing.bookedAt) {
      return { record: existing, booked: false };
    }
    const record: ConsultRecord = {
      ...existing,
      bookedAt: new Date().toISOString(),
      bookingStart: input.bookingStart,
      bookingEventId: input.bookingEventId,
      prepEventId: input.prepEventId ?? null,
      updatedAt: new Date().toISOString(),
    };
    this.save(record);
    return { record, booked: true };
  }

  async savePrepEventId(assessmentId: string, prepEventId: string | null): Promise<ConsultRecord | null> {
    const existing = this.byAssessment.get(assessmentId);
    if (!existing?.paidAt) return null;
    const record: ConsultRecord = {
      ...existing,
      prepEventId: prepEventId?.trim() || null,
      updatedAt: new Date().toISOString(),
    };
    this.save(record);
    return record;
  }

  async updateBookingStart(assessmentId: string, bookingStart: string): Promise<ConsultRecord | null> {
    const existing = this.byAssessment.get(assessmentId);
    if (!existing?.bookedAt) return null;
    const record: ConsultRecord = {
      ...existing,
      bookingStart,
      updatedAt: new Date().toISOString(),
    };
    this.save(record);
    return record;
  }

  async listBookedWithCalendarEvent(): Promise<ConsultRecord[]> {
    return [...this.byAssessment.values()].filter((record) =>
      Boolean(record.paidAt && record.bookedAt && record.bookingEventId)
    );
  }

  async saveIntake(
    assessmentId: string,
    intake: IntakeAnswers,
    options?: { markComplete?: boolean }
  ): Promise<ConsultRecord | null> {
    const existing = this.byAssessment.get(assessmentId);
    if (!existing?.paidAt) return null;
    const now = new Date().toISOString();
    const record = {
      ...existing,
      intake,
      intakeCompleteAt: options?.markComplete ? now : existing.intakeCompleteAt,
      updatedAt: now,
    };
    this.save(record);
    return record;
  }

  async ensureResumeToken(assessmentId: string): Promise<ConsultRecord | null> {
    const existing = this.byAssessment.get(assessmentId);
    if (!existing?.paidAt) return null;
    if (existing.intakeResumeToken) return existing;
    const record = {
      ...existing,
      intakeResumeToken: newIntakeResumeToken(),
      updatedAt: new Date().toISOString(),
    };
    this.save(record);
    return record;
  }

  async getByResumeToken(token: string): Promise<ConsultRecord | null> {
    const trimmed = token.trim();
    if (!trimmed) return null;
    for (const record of this.byAssessment.values()) {
      if (record.intakeResumeToken === trimmed && record.paidAt) return record;
    }
    return null;
  }

  async listBookedIncompleteIntake(): Promise<ConsultRecord[]> {
    return [...this.byAssessment.values()].filter(
      (record) =>
        Boolean(record.paidAt && record.bookedAt && record.bookingStart && !record.intakeCompleteAt)
    );
  }

  async markIntakeReminderSent(
    assessmentId: string,
    kind: "72h" | "24h"
  ): Promise<ConsultRecord | null> {
    const existing = this.byAssessment.get(assessmentId);
    if (!existing) return null;
    const now = new Date().toISOString();
    const record = {
      ...existing,
      intakeReminder72hSentAt:
        kind === "72h" ? now : existing.intakeReminder72hSentAt,
      intakeReminder24hSentAt:
        kind === "24h" ? now : existing.intakeReminder24hSentAt,
      updatedAt: now,
    };
    this.save(record);
    return record;
  }

  async savePlanGoogleDocId(assessmentId: string, planGoogleDocId: string): Promise<ConsultRecord | null> {
    const existing = this.byAssessment.get(assessmentId);
    if (!existing?.paidAt) return null;
    const record: ConsultRecord = {
      ...existing,
      planGoogleDocId: planGoogleDocId.trim(),
      updatedAt: new Date().toISOString(),
    };
    this.save(record);
    return record;
  }

  async saveWebsiteUnreadable(
    assessmentId: string,
    input: { url: string; reason: string } | null
  ): Promise<ConsultRecord | null> {
    const existing = this.byAssessment.get(assessmentId);
    if (!existing?.paidAt) return null;
    const record: ConsultRecord = {
      ...existing,
      websiteUnreadableUrl: input?.url.trim() || null,
      websiteUnreadableReason: input?.reason.trim() || null,
      updatedAt: new Date().toISOString(),
    };
    this.save(record);
    return record;
  }

  private save(record: ConsultRecord) {
    this.byAssessment.set(record.assessmentId, record);
    if (record.stripeSessionId) this.bySession.set(record.stripeSessionId, record);
  }
}

type ConsultRow = {
  assessment_id: string;
  email: string;
  customer_name: string;
  group_id?: string | null;
  company_areas?: string | null;
  stripe_session_id: string | null;
  paid_at: Date | string | null;
  booking_clicked_at: Date | string | null;
  booked_at: Date | string | null;
  booking_start: Date | string | null;
  booking_event_id: string | null;
  prep_event_id?: string | null;
  intake: IntakeAnswers | string | null;
  intake_complete_at: Date | string | null;
  intake_resume_token: string | null;
  intake_reminder_72h_sent_at: Date | string | null;
  intake_reminder_24h_sent_at: Date | string | null;
  plan_google_doc_id: string | null;
  website_unreadable_url: string | null;
  website_unreadable_reason: string | null;
  selected_areas: string | null;
  amount_cents: number | null;
  platform_id?: string | null;
  approved_at?: Date | string | null;
  platform_sync_status?: string | null;
  platform_sync_error?: string | null;
  command_center_sync_status?: string | null;
  command_center_sync_error?: string | null;
  created_at: Date | string;
  updated_at: Date | string;
};

function iso(value: Date | string | null): string | null {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString();
  return new Date(value).toISOString();
}

function readIntake(value: ConsultRow["intake"]): IntakeAnswers | null {
  if (!value) return null;
  if (typeof value === "string") {
    try {
      return JSON.parse(value) as IntakeAnswers;
    } catch {
      return null;
    }
  }
  return value;
}

function mapRow(row: ConsultRow): ConsultRecord {
  return {
    assessmentId: row.assessment_id,
    email: row.email,
    customerName: row.customer_name ?? "",
    groupId: row.group_id?.trim() || null,
    companyAreasEncoded: row.company_areas?.trim() || null,
    stripeSessionId: row.stripe_session_id,
    paidAt: iso(row.paid_at),
    bookingClickedAt: iso(row.booking_clicked_at),
    bookedAt: iso(row.booked_at),
    bookingStart: iso(row.booking_start),
    bookingEventId: row.booking_event_id,
    prepEventId: row.prep_event_id ?? null,
    intake: readIntake(row.intake),
    intakeCompleteAt: iso(row.intake_complete_at),
    intakeResumeToken: row.intake_resume_token,
    intakeReminder72hSentAt: iso(row.intake_reminder_72h_sent_at),
    intakeReminder24hSentAt: iso(row.intake_reminder_24h_sent_at),
    planGoogleDocId: row.plan_google_doc_id ?? null,
    websiteUnreadableUrl: row.website_unreadable_url ?? null,
    websiteUnreadableReason: row.website_unreadable_reason ?? null,
    selectedAreas: (row.selected_areas ?? "")
      .split(",")
      .map((area) => area.trim())
      .filter(Boolean),
    amountCents: typeof row.amount_cents === "number" ? row.amount_cents : null,
    platformId: row.platform_id?.trim() || null,
    approvedAt: iso(row.approved_at ?? null),
    platformSyncStatus: row.platform_sync_status?.trim() || null,
    platformSyncError: row.platform_sync_error?.trim() || null,
    commandCenterSyncStatus: row.command_center_sync_status?.trim() || null,
    commandCenterSyncError: row.command_center_sync_error?.trim() || null,
    createdAt: iso(row.created_at) ?? new Date().toISOString(),
    updatedAt: iso(row.updated_at) ?? new Date().toISOString(),
  };
}

function isPgMissingColumn(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code: string }).code === "42703"
  );
}

export class PostgresConsultStore implements ConsultStore {
  private pool: Pool;
  private followUpColumnsReady: boolean | null = null;
  private prepEventColumnReady: boolean | null = null;
  private platformColumnsReady: boolean | null = null;
  private commandCenterSyncColumnsReady: boolean | null = null;

  constructor(connectionString: string) {
    this.pool = new Pool({
      connectionString,
      ...PG_POOL_OPTIONS,
    });
  }

  private async followUpColumnsAvailable(): Promise<boolean> {
    if (this.followUpColumnsReady !== null) return this.followUpColumnsReady;
    try {
      await this.pool.query(
        `SELECT intake_complete_at, intake_resume_token,
                intake_reminder_72h_sent_at, intake_reminder_24h_sent_at
         FROM consults WHERE false`
      );
      this.followUpColumnsReady = true;
    } catch (error) {
      if (isPgMissingColumn(error)) {
        this.followUpColumnsReady = false;
      } else {
        throw error;
      }
    }
    return this.followUpColumnsReady;
  }

  private async prepEventColumnAvailable(): Promise<boolean> {
    if (this.prepEventColumnReady !== null) return this.prepEventColumnReady;
    try {
      await this.pool.query(`SELECT prep_event_id FROM consults WHERE false`);
      this.prepEventColumnReady = true;
    } catch (error) {
      if (isPgMissingColumn(error)) {
        this.prepEventColumnReady = false;
      } else {
        throw error;
      }
    }
    return this.prepEventColumnReady;
  }

  private async platformColumnsAvailable(): Promise<boolean> {
    if (this.platformColumnsReady !== null) return this.platformColumnsReady;
    try {
      await this.pool.query(
        `SELECT platform_id, approved_at, platform_sync_status, platform_sync_error
         FROM consults WHERE false`
      );
      this.platformColumnsReady = true;
    } catch (error) {
      if (isPgMissingColumn(error)) {
        this.platformColumnsReady = false;
      } else {
        throw error;
      }
    }
    return this.platformColumnsReady;
  }

  private async commandCenterSyncColumnsAvailable(): Promise<boolean> {
    if (this.commandCenterSyncColumnsReady !== null) return this.commandCenterSyncColumnsReady;
    try {
      await this.pool.query(
        `SELECT command_center_sync_status, command_center_sync_error
         FROM consults WHERE false`
      );
      this.commandCenterSyncColumnsReady = true;
    } catch (error) {
      if (isPgMissingColumn(error)) {
        this.commandCenterSyncColumnsReady = false;
      } else {
        throw error;
      }
    }
    return this.commandCenterSyncColumnsReady;
  }

  async upsertPending(input: PendingConsult): Promise<ConsultRecord> {
    const result = await this.pool.query<ConsultRow>(
      `INSERT INTO consults (
         assessment_id, email, customer_name, stripe_session_id, selected_areas, amount_cents
       )
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (assessment_id) DO UPDATE SET
         email = EXCLUDED.email,
         customer_name = CASE
           WHEN EXCLUDED.customer_name <> '' THEN EXCLUDED.customer_name
           ELSE consults.customer_name
         END,
         stripe_session_id = CASE
           WHEN consults.paid_at IS NULL THEN EXCLUDED.stripe_session_id
           ELSE consults.stripe_session_id
         END,
         selected_areas = CASE
           WHEN consults.paid_at IS NULL THEN EXCLUDED.selected_areas
           ELSE consults.selected_areas
         END,
         amount_cents = CASE
           WHEN consults.paid_at IS NULL THEN EXCLUDED.amount_cents
           ELSE consults.amount_cents
         END,
         updated_at = now()
       RETURNING *`,
      [
        input.assessmentId,
        input.email,
        input.customerName,
        input.stripeSessionId,
        input.selectedAreas.join(","),
        input.amountCents,
      ]
    );
    return mapRow(result.rows[0]);
  }

  async markPaid(input: PaidConsult): Promise<{ record: ConsultRecord; alreadyPaid: boolean }> {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const existing = await client.query<ConsultRow>(
        `SELECT * FROM consults
         WHERE assessment_id = $1 OR stripe_session_id = $2
         FOR UPDATE`,
        [input.assessmentId, input.stripeSessionId]
      );
      const row =
        existing.rows.find((item) => item.stripe_session_id === input.stripeSessionId) ??
        existing.rows.find((item) => item.assessment_id === input.assessmentId);
      if (row?.paid_at) {
        await client.query("COMMIT");
        return { record: mapRow(row), alreadyPaid: true };
      }
      const saved = row
        ? await client.query<ConsultRow>(
            `UPDATE consults SET
               email = $2,
               customer_name = CASE WHEN $3 <> '' THEN $3 ELSE customer_name END,
               stripe_session_id = COALESCE(stripe_session_id, $4),
               selected_areas = CASE WHEN $5 <> '' THEN $5 ELSE selected_areas END,
               amount_cents = COALESCE($6, amount_cents),
               paid_at = now(),
               updated_at = now()
             WHERE assessment_id = $1
             RETURNING *`,
            [
              row.assessment_id,
              input.email || row.email,
              input.customerName,
              input.stripeSessionId,
              input.selectedAreas?.join(",") ?? "",
              input.amountCents ?? null,
            ]
          )
        : await client.query<ConsultRow>(
            `INSERT INTO consults (
               assessment_id, email, customer_name, stripe_session_id, selected_areas, amount_cents, paid_at
             )
             VALUES ($1, $2, $3, $4, $5, $6, now())
             RETURNING *`,
            [
              input.assessmentId,
              input.email,
              input.customerName,
              input.stripeSessionId,
              input.selectedAreas?.join(",") ?? "",
              input.amountCents ?? null,
            ]
          );
      await client.query("COMMIT");
      return { record: mapRow(saved.rows[0]), alreadyPaid: false };
    } catch (error) {
      await rollback(client);
      throw error;
    } finally {
      client.release();
    }
  }

  async getByAssessmentId(assessmentId: string): Promise<ConsultRecord | null> {
    const result = await this.pool.query<ConsultRow>(
      "SELECT * FROM consults WHERE assessment_id = $1",
      [assessmentId]
    );
    return result.rows[0] ? mapRow(result.rows[0]) : null;
  }

  async getBySessionId(stripeSessionId: string): Promise<ConsultRecord | null> {
    const result = await this.pool.query<ConsultRow>(
      "SELECT * FROM consults WHERE stripe_session_id = $1",
      [stripeSessionId]
    );
    return result.rows[0] ? mapRow(result.rows[0]) : null;
  }

  async markBookingClicked(assessmentId: string): Promise<ConsultRecord | null> {
    const result = await this.pool.query<ConsultRow>(
      `UPDATE consults
       SET booking_clicked_at = COALESCE(booking_clicked_at, now()),
           updated_at = now()
       WHERE assessment_id = $1 AND paid_at IS NOT NULL
       RETURNING *`,
      [assessmentId]
    );
    return result.rows[0] ? mapRow(result.rows[0]) : null;
  }

  async bookConsult(input: {
    assessmentId: string;
    bookingStart: string;
    bookingEventId: string;
    prepEventId?: string | null;
  }): Promise<{ record: ConsultRecord | null; booked: boolean }> {
    const withPrep = await this.prepEventColumnAvailable();
    const result = await this.pool.query<ConsultRow>(
      withPrep
        ? `UPDATE consults
           SET booked_at = now(),
               booking_start = $2::timestamptz,
               booking_event_id = $3,
               prep_event_id = $4,
               updated_at = now()
           WHERE assessment_id = $1
             AND paid_at IS NOT NULL
             AND booked_at IS NULL
           RETURNING *`
        : `UPDATE consults
           SET booked_at = now(),
               booking_start = $2::timestamptz,
               booking_event_id = $3,
               updated_at = now()
           WHERE assessment_id = $1
             AND paid_at IS NOT NULL
             AND booked_at IS NULL
           RETURNING *`,
      withPrep
        ? [input.assessmentId, input.bookingStart, input.bookingEventId, input.prepEventId ?? null]
        : [input.assessmentId, input.bookingStart, input.bookingEventId]
    );
    if (!result.rows[0]) {
      const existing = await this.getByAssessmentId(input.assessmentId);
      return { record: existing, booked: false };
    }
    return { record: mapRow(result.rows[0]), booked: true };
  }

  async savePrepEventId(assessmentId: string, prepEventId: string | null): Promise<ConsultRecord | null> {
    if (!(await this.prepEventColumnAvailable())) {
      return this.getByAssessmentId(assessmentId);
    }
    const result = await this.pool.query<ConsultRow>(
      `UPDATE consults
       SET prep_event_id = $2,
           updated_at = now()
       WHERE assessment_id = $1 AND paid_at IS NOT NULL
       RETURNING *`,
      [assessmentId, prepEventId?.trim() || null]
    );
    return result.rows[0] ? mapRow(result.rows[0]) : null;
  }

  async updateBookingStart(assessmentId: string, bookingStart: string): Promise<ConsultRecord | null> {
    const result = await this.pool.query<ConsultRow>(
      `UPDATE consults
       SET booking_start = $2::timestamptz,
           updated_at = now()
       WHERE assessment_id = $1 AND booked_at IS NOT NULL
       RETURNING *`,
      [assessmentId, bookingStart]
    );
    return result.rows[0] ? mapRow(result.rows[0]) : null;
  }

  async listBookedWithCalendarEvent(): Promise<ConsultRecord[]> {
    const result = await this.pool.query<ConsultRow>(
      `SELECT * FROM consults
       WHERE paid_at IS NOT NULL
         AND booked_at IS NOT NULL
         AND booking_event_id IS NOT NULL`
    );
    return result.rows.map(mapRow);
  }

  async saveIntake(
    assessmentId: string,
    intake: IntakeAnswers,
    options?: { markComplete?: boolean }
  ): Promise<ConsultRecord | null> {
    if (await this.followUpColumnsAvailable()) {
      const result = await this.pool.query<ConsultRow>(
        `UPDATE consults
         SET intake = $2::jsonb,
             intake_complete_at = CASE WHEN $3 THEN now() ELSE intake_complete_at END,
             updated_at = now()
         WHERE assessment_id = $1 AND paid_at IS NOT NULL
         RETURNING *`,
        [assessmentId, JSON.stringify(intake), Boolean(options?.markComplete)]
      );
      return result.rows[0] ? mapRow(result.rows[0]) : null;
    }
    const result = await this.pool.query<ConsultRow>(
      `UPDATE consults
       SET intake = $2::jsonb,
           updated_at = now()
       WHERE assessment_id = $1 AND paid_at IS NOT NULL
       RETURNING *`,
      [assessmentId, JSON.stringify(intake)]
    );
    return result.rows[0] ? mapRow(result.rows[0]) : null;
  }

  async ensureResumeToken(assessmentId: string): Promise<ConsultRecord | null> {
    if (!(await this.followUpColumnsAvailable())) {
      return this.getByAssessmentId(assessmentId);
    }
    const result = await this.pool.query<ConsultRow>(
      `UPDATE consults
       SET intake_resume_token = COALESCE(intake_resume_token, $2),
           updated_at = now()
       WHERE assessment_id = $1 AND paid_at IS NOT NULL
       RETURNING *`,
      [assessmentId, newIntakeResumeToken()]
    );
    return result.rows[0] ? mapRow(result.rows[0]) : null;
  }

  async getByResumeToken(token: string): Promise<ConsultRecord | null> {
    const trimmed = token.trim();
    if (!trimmed) return null;
    if (!(await this.followUpColumnsAvailable())) return null;
    const result = await this.pool.query<ConsultRow>(
      `SELECT * FROM consults WHERE intake_resume_token = $1 AND paid_at IS NOT NULL`,
      [trimmed]
    );
    return result.rows[0] ? mapRow(result.rows[0]) : null;
  }

  async listBookedIncompleteIntake(): Promise<ConsultRecord[]> {
    if (!(await this.followUpColumnsAvailable())) return [];
    const result = await this.pool.query<ConsultRow>(
      `SELECT * FROM consults
       WHERE paid_at IS NOT NULL
         AND booked_at IS NOT NULL
         AND booking_start IS NOT NULL
         AND intake_complete_at IS NULL`
    );
    return result.rows.map(mapRow);
  }

  async markIntakeReminderSent(
    assessmentId: string,
    kind: "72h" | "24h"
  ): Promise<ConsultRecord | null> {
    if (!(await this.followUpColumnsAvailable())) {
      return this.getByAssessmentId(assessmentId);
    }
    const column =
      kind === "72h" ? "intake_reminder_72h_sent_at" : "intake_reminder_24h_sent_at";
    const result = await this.pool.query<ConsultRow>(
      `UPDATE consults
       SET ${column} = now(),
           updated_at = now()
       WHERE assessment_id = $1
       RETURNING *`,
      [assessmentId]
    );
    return result.rows[0] ? mapRow(result.rows[0]) : null;
  }

  async savePlanGoogleDocId(assessmentId: string, planGoogleDocId: string): Promise<ConsultRecord | null> {
    const result = await this.pool.query<ConsultRow>(
      `UPDATE consults
       SET plan_google_doc_id = $2,
           updated_at = now()
       WHERE assessment_id = $1 AND paid_at IS NOT NULL
       RETURNING *`,
      [assessmentId, planGoogleDocId.trim()]
    );
    return result.rows[0] ? mapRow(result.rows[0]) : null;
  }

  async saveWebsiteUnreadable(
    assessmentId: string,
    input: { url: string; reason: string } | null
  ): Promise<ConsultRecord | null> {
    const result = await this.pool.query<ConsultRow>(
      `UPDATE consults
       SET website_unreadable_url = $2,
           website_unreadable_reason = $3,
           updated_at = now()
       WHERE assessment_id = $1 AND paid_at IS NOT NULL
       RETURNING *`,
      [assessmentId, input?.url.trim() || null, input?.reason.trim() || null]
    );
    return result.rows[0] ? mapRow(result.rows[0]) : null;
  }

  async getLatestByWorkEmail(workEmail: string): Promise<ConsultRecord | null> {
    const needle = normalizeWorkEmail(workEmail);
    if (!needle) return null;
    const result = await this.pool.query<ConsultRow>(
      `SELECT * FROM consults
       WHERE lower(trim(email)) = $1
       ORDER BY updated_at DESC
       LIMIT 1`,
      [needle]
    );
    return result.rows[0] ? mapRow(result.rows[0]) : null;
  }

  async savePlatformSync(
    assessmentId: string,
    input: {
      platformId?: string | null;
      approvedAt?: string | null;
      platformSyncStatus: string;
      platformSyncError?: string | null;
    }
  ): Promise<ConsultRecord | null> {
    if (!(await this.platformColumnsAvailable())) {
      return this.getByAssessmentId(assessmentId);
    }
    const result = await this.pool.query<ConsultRow>(
      `UPDATE consults
       SET platform_id = COALESCE($2, platform_id),
           approved_at = COALESCE($3::timestamptz, approved_at),
           platform_sync_status = $4,
           platform_sync_error = $5,
           updated_at = now()
       WHERE assessment_id = $1
       RETURNING *`,
      [
        assessmentId,
        input.platformId ?? null,
        input.approvedAt ?? null,
        input.platformSyncStatus,
        input.platformSyncError ?? null,
      ]
    );
    return result.rows[0] ? mapRow(result.rows[0]) : null;
  }

  async saveCommandCenterSync(
    assessmentId: string,
    input: {
      commandCenterSyncStatus: string;
      commandCenterSyncError?: string | null;
    }
  ): Promise<ConsultRecord | null> {
    if (!(await this.commandCenterSyncColumnsAvailable())) {
      return this.getByAssessmentId(assessmentId);
    }
    const result = await this.pool.query<ConsultRow>(
      `UPDATE consults
       SET command_center_sync_status = $2,
           command_center_sync_error = $3,
           updated_at = now()
       WHERE assessment_id = $1
       RETURNING *`,
      [assessmentId, input.commandCenterSyncStatus, input.commandCenterSyncError ?? null]
    );
    return result.rows[0] ? mapRow(result.rows[0]) : null;
  }
}

async function rollback(client: PoolClient) {
  try {
    await client.query("ROLLBACK");
  } catch {
    // The connection may already be closed.
  }
}

let memoryStore: MemoryConsultStore | null = null;
let postgresStore: PostgresConsultStore | null = null;

export function consultStoreUsesMemory(): boolean {
  const mode = process.env.CONSULT_STORE?.trim().toLowerCase();
  if (mode === "memory") return true;
  if (mode === "postgres") return false;
  return !process.env.DATABASE_URL?.trim();
}

export function getConsultStore(): ConsultStore {
  if (consultStoreUsesMemory()) {
    if (!memoryStore) memoryStore = new MemoryConsultStore();
    return memoryStore;
  }
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set.");
  }
  if (!postgresStore) postgresStore = new PostgresConsultStore(connectionString);
  return postgresStore;
}

export function resetConsultStoreForTests() {
  memoryStore = new MemoryConsultStore();
  postgresStore = null;
}
