import { Pool } from "pg";
import { PG_POOL_OPTIONS } from "@/lib/pg-pool";
import { consultStoreUsesMemory } from "@/lib/consult-store";
import { decryptSecret, encryptSecret } from "@/lib/google-calendar-crypto";

export type GoogleCalendarCredentials = {
  calendarId: string;
  refreshToken: string;
  updatedAt: string;
};

export interface GoogleCalendarCredentialsStore {
  save(input: { refreshToken: string; calendarId?: string }): Promise<void>;
  load(): Promise<GoogleCalendarCredentials | null>;
  clear(): Promise<void>;
}

class MemoryGoogleCalendarCredentialsStore implements GoogleCalendarCredentialsStore {
  private row: GoogleCalendarCredentials | null = null;

  async save(input: { refreshToken: string; calendarId?: string }): Promise<void> {
    this.row = {
      refreshToken: input.refreshToken,
      calendarId: input.calendarId?.trim() || "primary",
      updatedAt: new Date().toISOString(),
    };
  }

  async load(): Promise<GoogleCalendarCredentials | null> {
    return this.row;
  }

  async clear(): Promise<void> {
    this.row = null;
  }
}

type CredRow = {
  encrypted_refresh_token: string;
  calendar_id: string;
  updated_at: Date | string;
};

class PostgresGoogleCalendarCredentialsStore implements GoogleCalendarCredentialsStore {
  private pool: Pool;

  constructor(connectionString: string) {
    this.pool = new Pool({ connectionString, ...PG_POOL_OPTIONS });
  }

  async save(input: { refreshToken: string; calendarId?: string }): Promise<void> {
    const encrypted = encryptSecret(input.refreshToken);
    const calendarId = input.calendarId?.trim() || "primary";
    await this.pool.query(
      `INSERT INTO google_calendar_credentials (id, encrypted_refresh_token, calendar_id, updated_at)
       VALUES ('default', $1, $2, now())
       ON CONFLICT (id) DO UPDATE SET
         encrypted_refresh_token = EXCLUDED.encrypted_refresh_token,
         calendar_id = EXCLUDED.calendar_id,
         updated_at = now()`,
      [encrypted, calendarId]
    );
  }

  async load(): Promise<GoogleCalendarCredentials | null> {
    const result = await this.pool.query<CredRow>(
      "SELECT encrypted_refresh_token, calendar_id, updated_at FROM google_calendar_credentials WHERE id = 'default'"
    );
    const row = result.rows[0];
    if (!row) return null;
    return {
      refreshToken: decryptSecret(row.encrypted_refresh_token),
      calendarId: row.calendar_id || "primary",
      updatedAt: new Date(row.updated_at).toISOString(),
    };
  }

  async clear(): Promise<void> {
    await this.pool.query("DELETE FROM google_calendar_credentials WHERE id = 'default'");
  }
}

let memoryStore: MemoryGoogleCalendarCredentialsStore | null = null;
let postgresStore: PostgresGoogleCalendarCredentialsStore | null = null;

export function getGoogleCalendarCredentialsStore(): GoogleCalendarCredentialsStore {
  if (consultStoreUsesMemory()) {
    if (!memoryStore) memoryStore = new MemoryGoogleCalendarCredentialsStore();
    return memoryStore;
  }
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set.");
  }
  if (!postgresStore) postgresStore = new PostgresGoogleCalendarCredentialsStore(connectionString);
  return postgresStore;
}

export function resetGoogleCalendarCredentialsStoreForTests() {
  memoryStore = new MemoryGoogleCalendarCredentialsStore();
  postgresStore = null;
}