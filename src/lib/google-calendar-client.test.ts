import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  exchangeGoogleAuthCode,
  GoogleCalendarConnectError,
} from "@/lib/google-calendar-client";
import { resetGoogleCalendarCredentialsStoreForTests } from "@/lib/google-calendar-credentials-store";
import { PG_CONNECTION_TIMEOUT_MS } from "@/lib/pg-pool";

const original = { ...process.env };

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("exchangeGoogleAuthCode", () => {
  afterEach(() => {
    process.env = { ...original };
    resetGoogleCalendarCredentialsStoreForTests();
  });

  it("uses a Neon-safe database connection timeout", () => {
    assert.ok(PG_CONNECTION_TIMEOUT_MS >= 15_000);
  });

  it("maps a Google token error instead of a generic save failure", async () => {
    process.env.GOOGLE_CLIENT_ID = "test-client-id.apps.googleusercontent.com";
    process.env.GOOGLE_CLIENT_SECRET = "test-client-secret";
    process.env.CONSULT_STORE = "memory";
    process.env.GOOGLE_CALENDAR_TOKEN_KEY = "unit-test-encryption-key";
    delete process.env.DATABASE_URL;

    await assert.rejects(
      () =>
        exchangeGoogleAuthCode({
          code: "auth-code",
          origin: "http://localhost:43127",
          fetchImpl: async () => jsonResponse(401, { error: "invalid_client" }),
        }),
      (error: unknown) => {
        assert.ok(error instanceof GoogleCalendarConnectError);
        assert.equal(error.kind, "token");
        assert.equal(error.googleError, "invalid_client");
        assert.equal(error.message, "Google token exchange failed (invalid_client).");
        assert.doesNotMatch(error.message, /Could not save Google credentials/);
        return true;
      }
    );
  });

  it("maps a successful token with no refresh token to a reconnect message", async () => {
    process.env.GOOGLE_CLIENT_ID = "test-client-id.apps.googleusercontent.com";
    process.env.GOOGLE_CLIENT_SECRET = "test-client-secret";
    process.env.CONSULT_STORE = "memory";
    process.env.GOOGLE_CALENDAR_TOKEN_KEY = "unit-test-encryption-key";
    delete process.env.DATABASE_URL;

    await assert.rejects(
      () =>
        exchangeGoogleAuthCode({
          code: "auth-code",
          origin: "http://localhost:43127",
          fetchImpl: async () => jsonResponse(200, { access_token: "ya29.not-a-real-token" }),
        }),
      (error: unknown) => {
        assert.ok(error instanceof GoogleCalendarConnectError);
        assert.equal(error.kind, "token");
        assert.match(error.message, /did not return a refresh token/);
        return true;
      }
    );
  });

  it("saves the refresh token when Google returns one", async () => {
    process.env.GOOGLE_CLIENT_ID = "test-client-id.apps.googleusercontent.com";
    process.env.GOOGLE_CLIENT_SECRET = "test-client-secret";
    process.env.CONSULT_STORE = "memory";
    process.env.GOOGLE_CALENDAR_TOKEN_KEY = "unit-test-encryption-key";
    delete process.env.DATABASE_URL;

    const result = await exchangeGoogleAuthCode({
      code: "auth-code",
      origin: "http://localhost:43127",
      fetchImpl: async () =>
        jsonResponse(200, { access_token: "ya29.not-a-real-token", refresh_token: "refresh-ok" }),
    });
    assert.equal(result.refreshToken, "refresh-ok");
  });
});
