import { mergeCalendarPlanDocLine } from "@/lib/consult-plan-doc-format";
import {
  GOOGLE_OAUTH_SCOPES,
  googleCalendarId,
  googleOAuthRedirectUri,
  productionGoogleCallbackUri,
} from "@/lib/google-calendar-config";
import { getGoogleCalendarCredentialsStore } from "@/lib/google-calendar-credentials-store";
import type { BusyInterval } from "@/lib/consult-booking-slots";

type TokenResponse = {
  access_token?: string;
  expires_in?: number;
  refresh_token?: string;
  error?: string;
  error_description?: string;
};

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export type GoogleCalendarConnectKind = "config" | "token" | "save";

export class GoogleCalendarConnectError extends Error {
  readonly kind: GoogleCalendarConnectKind;
  readonly googleError?: string;

  constructor(kind: GoogleCalendarConnectKind, message: string, googleError?: string) {
    super(message);
    this.name = "GoogleCalendarConnectError";
    this.kind = kind;
    this.googleError = googleError;
  }
}

function googleErrorCode(value: unknown): string | undefined {
  return typeof value === "string" && /^[a-zA-Z0-9_]+$/.test(value) ? value : undefined;
}

async function readTokenResponse(response: Response): Promise<TokenResponse> {
  const text = await response.text();
  try {
    return JSON.parse(text) as TokenResponse;
  } catch {
    return {};
  }
}

export function googleCalendarMockEnabled(): boolean {
  return process.env.GOOGLE_CALENDAR_MOCK === "1";
}

export function hasGoogleOAuthClient(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim());
}

export async function isGoogleCalendarConnected(): Promise<boolean> {
  if (googleCalendarMockEnabled()) return true;
  if (!hasGoogleOAuthClient() || !process.env.GOOGLE_CALENDAR_TOKEN_KEY?.trim()) return false;
  const creds = await getGoogleCalendarCredentialsStore().load();
  return Boolean(creds?.refreshToken);
}

export function buildGoogleConnectUrl(origin: string, state: string): string {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  if (!clientId) throw new Error("GOOGLE_CLIENT_ID is not set.");
  const redirectUri =
    process.env.NODE_ENV === "production" ? productionGoogleCallbackUri() : googleOAuthRedirectUri(origin);
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: GOOGLE_OAUTH_SCOPES,
    access_type: "offline",
    prompt: "consent",
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export async function exchangeGoogleAuthCode(input: {
  code: string;
  origin: string;
  fetchImpl?: FetchLike;
}): Promise<{ refreshToken: string }> {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    throw new GoogleCalendarConnectError("config", "Google OAuth client is not configured.");
  }
  const redirectUri =
    process.env.NODE_ENV === "production" ? productionGoogleCallbackUri() : googleOAuthRedirectUri(input.origin);
  const body = new URLSearchParams({
    code: input.code,
    client_id: clientId,
    client_secret: clientSecret,
    redirect_uri: redirectUri,
    grant_type: "authorization_code",
  });
  let response: Response;
  try {
    response = await (input.fetchImpl ?? fetch)("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
  } catch {
    throw new GoogleCalendarConnectError("token", "Could not reach Google to finish connecting.");
  }
  const json = await readTokenResponse(response);
  if (!response.ok || !json.refresh_token) {
    const code = googleErrorCode(json.error);
    throw new GoogleCalendarConnectError(
      "token",
      code
        ? `Google token exchange failed (${code}).`
        : !response.ok
          ? `Google token exchange failed (HTTP ${response.status}).`
          : "Google did not return a refresh token. Try Connect again.",
      code
    );
  }
  try {
    await getGoogleCalendarCredentialsStore().save({ refreshToken: json.refresh_token, calendarId: googleCalendarId() });
  } catch {
    throw new GoogleCalendarConnectError("save", "Could not save Google credentials to the database.");
  }
  return { refreshToken: json.refresh_token };
}

async function accessTokenFromRefresh(refreshToken: string): Promise<string> {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    throw new Error("Google OAuth client is not configured.");
  }
  const body = new URLSearchParams({
    refresh_token: refreshToken,
    client_id: clientId,
    client_secret: clientSecret,
    grant_type: "refresh_token",
  });
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  const json = (await response.json()) as TokenResponse & { error?: string };
  if (!response.ok || !json.access_token) {
    throw new Error(json.error ?? "Could not refresh Google access token.");
  }
  return json.access_token;
}

async function withAccessToken<T>(run: (token: string, calendarId: string) => Promise<T>): Promise<T> {
  if (googleCalendarMockEnabled()) {
    return run("mock-access-token", googleCalendarId());
  }
  const creds = await getGoogleCalendarCredentialsStore().load();
  if (!creds?.refreshToken) {
    throw new Error("Google Calendar is not connected.");
  }
  const token = await accessTokenFromRefresh(creds.refreshToken);
  return run(token, creds.calendarId || googleCalendarId());
}

export async function queryFreeBusy(input: { timeMin: string; timeMax: string }): Promise<BusyInterval[]> {
  if (googleCalendarMockEnabled()) {
    return readMockBusy();
  }
  return withAccessToken(async (token, calendarId) => {
    const response = await fetch("https://www.googleapis.com/calendar/v3/freeBusy", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        timeMin: input.timeMin,
        timeMax: input.timeMax,
        items: [{ id: calendarId }],
      }),
    });
    const json = (await response.json()) as {
      calendars?: Record<string, { busy?: BusyInterval[] }>;
      error?: { message?: string };
    };
    if (!response.ok) {
      throw new Error(json.error?.message ?? "Google freeBusy failed.");
    }
    return json.calendars?.[calendarId]?.busy ?? [];
  });
}

export type CreatedCalendarEvent = {
  id: string;
  htmlLink?: string;
  hangoutLink?: string;
};

export async function createConsultCalendarEvent(input: {
  start: string;
  end: string;
  summary: string;
  description: string;
  attendeeEmail: string;
}): Promise<CreatedCalendarEvent> {
  if (googleCalendarMockEnabled()) {
    const id = `mock-event-${input.start}`;
    return {
      id,
      htmlLink: "https://calendar.google.com/mock",
      hangoutLink: "https://meet.google.com/mock-consult",
    };
  }
  return withAccessToken(async (token, calendarId) => {
    const response = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events?conferenceDataVersion=1&sendUpdates=all`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          summary: input.summary,
          description: input.description,
          start: { dateTime: input.start },
          end: { dateTime: input.end },
          attendees: [{ email: input.attendeeEmail }],
          conferenceData: {
            createRequest: {
              requestId: `consult-${input.start}`,
              conferenceSolutionKey: { type: "hangoutsMeet" },
            },
          },
        }),
      }
    );
    const json = (await response.json()) as CreatedCalendarEvent & { error?: { message?: string } };
    if (!response.ok || !json.id) {
      throw new Error(json.error?.message ?? "Could not create calendar event.");
    }
    return json;
  });
}

export async function patchConsultCalendarEventPlanDocLink(input: {
  eventId: string;
  docUrl: string;
  fetchImpl?: FetchLike;
}): Promise<void> {
  const eventId = input.eventId.trim();
  const docUrl = input.docUrl.trim();
  if (!eventId || !docUrl) {
    throw new Error("Calendar event and plan doc URL are required.");
  }
  if (googleCalendarMockEnabled()) return;

  const fetchImpl = input.fetchImpl ?? fetch;
  await withAccessToken(async (token, calendarId) => {
    const base = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}`;
    const getResponse = await fetchImpl(`${base}?fields=description`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const existing = (await getResponse.json()) as { description?: string; error?: { message?: string } };
    if (!getResponse.ok) {
      throw new Error(existing.error?.message ?? "Could not load calendar event.");
    }
    const description = mergeCalendarPlanDocLine(existing.description ?? "", docUrl);
    const patchResponse = await fetchImpl(`${base}?sendUpdates=none`, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ description }),
    });
    const patched = (await patchResponse.json()) as { error?: { message?: string } };
    if (!patchResponse.ok) {
      throw new Error(patched.error?.message ?? "Could not update calendar event.");
    }
  });
}

function readMockBusy(): BusyInterval[] {
  try {
    const raw = process.env.GOOGLE_CALENDAR_MOCK_BUSY?.trim();
    if (!raw) return [];
    return JSON.parse(raw) as BusyInterval[];
  } catch {
    return [];
  }
}