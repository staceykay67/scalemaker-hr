import { Pool, type PoolClient } from "pg";
import { PG_POOL_OPTIONS } from "@/lib/pg-pool";
import type { IntakeAnswers } from "@/lib/consult-intake";

export type ConsultRecord = {
  assessmentId: string;
  email: string;
  customerName: string;
  stripeSessionId: string | null;
  paidAt: string | null;
  bookingClickedAt: string | null;
  bookedAt: string | null;
  bookingStart: string | null;
  bookingEventId: string | null;
  intake: IntakeAnswers | null;
  selectedAreas: string[];
  amountCents: number | null;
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
  }): Promise<{ record: ConsultRecord | null; booked: boolean }>;
  saveIntake(assessmentId: string, intake: IntakeAnswers): Promise<ConsultRecord | null>;
}

type MemoryRow = ConsultRecord;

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
      stripeSessionId: existing?.paidAt ? existing.stripeSessionId : input.stripeSessionId,
      paidAt: existing?.paidAt ?? null,
      bookingClickedAt: existing?.bookingClickedAt ?? null,
      bookedAt: existing?.bookedAt ?? null,
      bookingStart: existing?.bookingStart ?? null,
      bookingEventId: existing?.bookingEventId ?? null,
      intake: existing?.intake ?? null,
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
      stripeSessionId: input.stripeSessionId,
      paidAt: now,
      bookingClickedAt: existing?.bookingClickedAt ?? null,
      bookedAt: existing?.bookedAt ?? null,
      bookingStart: existing?.bookingStart ?? null,
      bookingEventId: existing?.bookingEventId ?? null,
      intake: existing?.intake ?? null,
      selectedAreas: input.selectedAreas?.length ? input.selectedAreas : existing?.selectedAreas ?? [],
      amountCents: input.amountCents ?? existing?.amountCents ?? null,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    this.save(record);
    return { record, alreadyPaid: false };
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
      updatedAt: new Date().toISOString(),
    };
    this.save(record);
    return { record, booked: true };
  }

  async saveIntake(assessmentId: string, intake: IntakeAnswers): Promise<ConsultRecord | null> {
    const existing = this.byAssessment.get(assessmentId);
    if (!existing?.paidAt) return null;
    const record = { ...existing, intake, updatedAt: new Date().toISOString() };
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
  stripe_session_id: string | null;
  paid_at: Date | string | null;
  booking_clicked_at: Date | string | null;
  booked_at: Date | string | null;
  booking_start: Date | string | null;
  booking_event_id: string | null;
  intake: IntakeAnswers | string | null;
  selected_areas: string | null;
  amount_cents: number | null;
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
    stripeSessionId: row.stripe_session_id,
    paidAt: iso(row.paid_at),
    bookingClickedAt: iso(row.booking_clicked_at),
    bookedAt: iso(row.booked_at),
    bookingStart: iso(row.booking_start),
    bookingEventId: row.booking_event_id,
    intake: readIntake(row.intake),
    selectedAreas: (row.selected_areas ?? "")
      .split(",")
      .map((area) => area.trim())
      .filter(Boolean),
    amountCents: typeof row.amount_cents === "number" ? row.amount_cents : null,
    createdAt: iso(row.created_at) ?? new Date().toISOString(),
    updatedAt: iso(row.updated_at) ?? new Date().toISOString(),
  };
}

export class PostgresConsultStore implements ConsultStore {
  private pool: Pool;

  constructor(connectionString: string) {
    this.pool = new Pool({
      connectionString,
      ...PG_POOL_OPTIONS,
    });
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
  }): Promise<{ record: ConsultRecord | null; booked: boolean }> {
    const result = await this.pool.query<ConsultRow>(
      `UPDATE consults
       SET booked_at = now(),
           booking_start = $2::timestamptz,
           booking_event_id = $3,
           updated_at = now()
       WHERE assessment_id = $1
         AND paid_at IS NOT NULL
         AND booked_at IS NULL
       RETURNING *`,
      [input.assessmentId, input.bookingStart, input.bookingEventId]
    );
    if (!result.rows[0]) {
      const existing = await this.getByAssessmentId(input.assessmentId);
      return { record: existing, booked: false };
    }
    return { record: mapRow(result.rows[0]), booked: true };
  }

  async saveIntake(assessmentId: string, intake: IntakeAnswers): Promise<ConsultRecord | null> {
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
