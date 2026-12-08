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

export type MockCalendarEvent = {
  id: string;
  summary: string;
  description: string;
  start: string;
  end: string;
  status: "confirmed" | "cancelled";
  attendees: string[];
  visibility: "default" | "private";
  extendedProperties?: { private?: Record<string, string> };
  hangoutLink?: string;
  sendUpdates: "all" | "none";
};

const mockEvents = new Map<string, MockCalendarEvent>();

export function resetMockGoogleCalendarForTests(): void {
  mockEvents.clear();
}

export function seedMockGoogleCalendarEvent(event: MockCalendarEvent): void {
  mockEvents.set(event.id, event);
}

export function listMockGoogleCalendarEvents(): MockCalendarEvent[] {
  return [...mockEvents.values()];
}

export function readMockGoogleCalendarEvent(id: string): MockCalendarEvent | undefined {
  return mockEvents.get(id);
}

export function mutateMockGoogleCalendarEvent(id: string, patch: Partial<MockCalendarEvent>): void {
  const existing = mockEvents.get(id);
  if (!existing) throw new Error(`Mock calendar event ${id} was not found.`);
  mockEvents.set(id, { ...existing, ...patch, id: existing.id });
}

export type GoogleCalendarEventView = {
  id: string;
  status: "confirmed" | "cancelled" | "tentative";
  summary: string;
  description: string;
  start: string | null;
  end: string | null;
  visibility: string;
  attendees: string[];
  privateProperties: Record<string, string>;
};

function viewFromMock(event: MockCalendarEvent): GoogleCalendarEventView {
  return {
    id: event.id,
    status: event.status,
    summary: event.summary,
    description: event.description,
    start: event.start,
    end: event.end,
    visibility: event.visibility,
    attendees: event.attendees,
    privateProperties: event.extendedProperties?.private ?? {},
  };
}

export async function createConsultCalendarEvent(input: {
  start: string;
  end: string;
  summary: string;
  description: string;
  attendeeEmail: string;
}): Promise<CreatedCalendarEvent> {
  if (googleCalendarMockEnabled()) {
    const id = `mock-event-${input.start}`;
    const hangoutLink = "https://meet.google.com/mock-consult";
    mockEvents.set(id, {
      id,
      summary: input.summary,
      description: input.description,
      start: input.start,
      end: input.end,
      status: "confirmed",
      attendees: [input.attendeeEmail],
      visibility: "default",
      hangoutLink,
      sendUpdates: "all",
    });
    return {
      id,
      htmlLink: "https://calendar.google.com/mock",
      hangoutLink,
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

export async function createPrepCalendarEvent(input: {
  start: string;
  end: string;
  summary: string;
  description: string;
  assessmentId: string;
}): Promise<CreatedCalendarEvent> {
  const assessmentId = input.assessmentId.trim();
  if (googleCalendarMockEnabled()) {
    const id = `mock-prep-${assessmentId}`;
    mockEvents.set(id, {
      id,
      summary: input.summary,
      description: input.description,
      start: input.start,
      end: input.end,
      status: "confirmed",
      attendees: [],
      visibility: "private",
      extendedProperties: {
        private: { consultId: assessmentId, assessmentId },
      },
      sendUpdates: "none",
    });
    return { id, htmlLink: "https://calendar.google.com/mock-prep" };
  }
  return withAccessToken(async (token, calendarId) => {
    const response = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events?sendUpdates=none`,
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
          visibility: "private",
          extendedProperties: {
            private: { consultId: assessmentId, assessmentId },
          },
        }),
      }
    );
    const json = (await response.json()) as CreatedCalendarEvent & { error?: { message?: string } };
    if (!response.ok || !json.id) {
      throw new Error(json.error?.message ?? "Could not create the prep calendar event.");
    }
    return json;
  });
}

function eventViewFromGoogle(json: {
  id?: string;
  status?: string;
  summary?: string;
  description?: string;
  visibility?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
  attendees?: Array<{ email?: string }>;
  extendedProperties?: { private?: Record<string, string> };
}): GoogleCalendarEventView | null {
  if (!json.id) return null;
  const status = json.status === "cancelled" || json.status === "tentative" ? json.status : "confirmed";
  return {
    id: json.id,
    status,
    summary: json.summary ?? "",
    description: json.description ?? "",
    start: json.start?.dateTime ?? json.start?.date ?? null,
    end: json.end?.dateTime ?? json.end?.date ?? null,
    visibility: json.visibility ?? "default",
    attendees: (json.attendees ?? []).map((attendee) => attendee.email ?? "").filter(Boolean),
    privateProperties: json.extendedProperties?.private ?? {},
  };
}

export async function getCalendarEvent(eventId: string): Promise<GoogleCalendarEventView | null> {
  const id = eventId.trim();
  if (!id) return null;
  if (googleCalendarMockEnabled()) {
    const event = mockEvents.get(id);
    return event ? viewFromMock(event) : null;
  }
  return withAccessToken(async (token, calendarId) => {
    const response = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(id)}?fields=id,status,summary,description,start,end,visibility,attendees,extendedProperties`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (response.status === 404 || response.status === 410) return null;
    const json = (await response.json()) as { error?: { message?: string } } & Parameters<
      typeof eventViewFromGoogle
    >[0];
    if (!response.ok) {
      throw new Error(json.error?.message ?? "Could not load calendar event.");
    }
    return eventViewFromGoogle(json);
  });
}

export async function patchCalendarEventTimes(input: {
  eventId: string;
  start: string;
  end: string;
}): Promise<void> {
  const eventId = input.eventId.trim();
  if (!eventId) throw new Error("Calendar event id is required.");
  if (googleCalendarMockEnabled()) {
    mutateMockGoogleCalendarEvent(eventId, { start: input.start, end: input.end });
    return;
  }
  await withAccessToken(async (token, calendarId) => {
    const response = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}?sendUpdates=none`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          start: { dateTime: input.start },
          end: { dateTime: input.end },
        }),
      }
    );
    const json = (await response.json()) as { error?: { message?: string } };
    if (!response.ok) {
      throw new Error(json.error?.message ?? "Could not move calendar event.");
    }
  });
}

export async function patchCalendarEventDescription(input: {
  eventId: string;
  description: string;
}): Promise<void> {
  const eventId = input.eventId.trim();
  if (!eventId) throw new Error("Calendar event id is required.");
  if (googleCalendarMockEnabled()) {
    mutateMockGoogleCalendarEvent(eventId, { description: input.description });
    return;
  }
  await withAccessToken(async (token, calendarId) => {
    const response = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}?sendUpdates=none`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ description: input.description }),
      }
    );
    const json = (await response.json()) as { error?: { message?: string } };
    if (!response.ok) {
      throw new Error(json.error?.message ?? "Could not update calendar event description.");
    }
  });
}

export async function deleteCalendarEvent(eventId: string): Promise<void> {
  const id = eventId.trim();
  if (!id) return;
  if (googleCalendarMockEnabled()) {
    mockEvents.delete(id);
    return;
  }
  await withAccessToken(async (token, calendarId) => {
    const response = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(id)}?sendUpdates=none`,
      {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    if (response.status === 404 || response.status === 410 || response.status === 204) return;
    if (!response.ok) {
      let message = "Could not delete calendar event.";
      try {
        const json = (await response.json()) as { error?: { message?: string } };
        if (json.error?.message) message = json.error.message;
      } catch {
        // Empty delete bodies are normal.
      }
      throw new Error(message);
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