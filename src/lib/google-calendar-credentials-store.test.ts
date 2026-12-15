import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  getGoogleCalendarCredentialsStore,
  resetGoogleCalendarCredentialsStoreForTests,
} from "@/lib/google-calendar-credentials-store";

const original = { ...process.env };

describe("google calendar credentials store", () => {
  afterEach(() => {
    process.env = { ...original };
    resetGoogleCalendarCredentialsStoreForTests();
  });

  it("stores and loads refresh tokens in memory mode", async () => {
    process.env.CONSULT_STORE = "memory";
    process.env.GOOGLE_CALENDAR_TOKEN_KEY = "unit-test-encryption-key";
    delete process.env.DATABASE_URL;
    const store = getGoogleCalendarCredentialsStore();
    await store.save({ refreshToken: "refresh-abc", calendarId: "primary" });
    const loaded = await store.load();
    assert.equal(loaded?.refreshToken, "refresh-abc");
    assert.equal(loaded?.calendarId, "primary");
  });
});