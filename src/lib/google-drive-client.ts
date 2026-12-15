import {
  CONSULT_PLAN_DRIVE_FOLDER,
  type PlanDocBlock,
  googleDocEditUrl,
} from "@/lib/consult-plan-doc-format";
import { googleCalendarMockEnabled } from "@/lib/google-calendar-client";

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export class GoogleDriveScopeError extends Error {
  constructor(message = "Google Drive scope is missing on the connected account.") {
    super(message);
    this.name = "GoogleDriveScopeError";
  }
}

export function googleDriveMockEnabled(): boolean {
  return googleCalendarMockEnabled() || process.env.GOOGLE_DRIVE_MOCK === "1";
}

async function accessTokenFromRefresh(refreshToken: string, fetchImpl: FetchLike): Promise<string> {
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
  const response = await fetchImpl("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  const json = (await response.json()) as { access_token?: string; error?: string };
  if (!response.ok || !json.access_token) {
    throw new Error(json.error ?? "Could not refresh Google access token.");
  }
  return json.access_token;
}

async function withDriveAccess<T>(run: (token: string, fetchImpl: FetchLike) => Promise<T>, fetchImpl?: FetchLike): Promise<T> {
  const fetcher = fetchImpl ?? fetch;
  if (googleDriveMockEnabled()) {
    return run("mock-drive-token", fetcher);
  }
  const { getGoogleCalendarCredentialsStore } = await import("@/lib/google-calendar-credentials-store");
  const creds = await getGoogleCalendarCredentialsStore().load();
  if (!creds?.refreshToken) {
    throw new Error("Google Calendar is not connected.");
  }
  const token = await accessTokenFromRefresh(creds.refreshToken, fetcher);
  return run(token, fetcher);
}

function driveScopeError(response: Response, json: { error?: { message?: string; errors?: Array<{ reason?: string }> } }): boolean {
  if (response.status !== 403) return false;
  const message = json.error?.message?.toLowerCase() ?? "";
  if (message.includes("insufficient") && message.includes("scope")) return true;
  const reasons = json.error?.errors?.map((item) => item.reason) ?? [];
  return reasons.includes("insufficientPermissions");
}

function namedStyle(block: PlanDocBlock): string {
  if (block.style === "TITLE") return "TITLE";
  if (block.style === "HEADING_1") return "HEADING_1";
  if (block.style === "HEADING_2") return "HEADING_2";
  return "NORMAL_TEXT";
}

export function buildDocsInsertRequests(blocks: PlanDocBlock[], startIndex = 1): unknown[] {
  const requests: unknown[] = [];
  let index = startIndex;
  for (const block of blocks) {
    const text = `${block.text.trim()}\n`;
    const start = index;
    const end = index + text.length;
    requests.push({
      insertText: {
        location: { index },
        text,
      },
    });
    if (block.style !== "NORMAL") {
      requests.push({
        updateParagraphStyle: {
          range: { startIndex: start, endIndex: end },
          paragraphStyle: { namedStyleType: namedStyle(block) },
          fields: "namedStyleType",
        },
      });
    }
    index = end;
  }
  return requests;
}

async function findFolderId(token: string, fetchImpl: FetchLike): Promise<string | null> {
  const query = encodeURIComponent(
    `mimeType='application/vnd.google-apps.folder' and name='${CONSULT_PLAN_DRIVE_FOLDER.replace(/'/g, "\\'")}' and trashed=false`
  );
  const response = await fetchImpl(
    `https://www.googleapis.com/drive/v3/files?q=${query}&fields=files(id)&pageSize=1&spaces=drive`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  const json = (await response.json()) as { files?: Array<{ id?: string }>; error?: { message?: string; errors?: Array<{ reason?: string }> } };
  if (!response.ok) {
    if (driveScopeError(response, json)) throw new GoogleDriveScopeError();
    throw new Error(json.error?.message ?? "Could not list Drive folders.");
  }
  return json.files?.[0]?.id ?? null;
}

async function createFolder(token: string, fetchImpl: FetchLike): Promise<string> {
  const response = await fetchImpl("https://www.googleapis.com/drive/v3/files", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      name: CONSULT_PLAN_DRIVE_FOLDER,
      mimeType: "application/vnd.google-apps.folder",
    }),
  });
  const json = (await response.json()) as { id?: string; error?: { message?: string; errors?: Array<{ reason?: string }> } };
  if (!response.ok || !json.id) {
    if (driveScopeError(response, json)) throw new GoogleDriveScopeError();
    throw new Error(json.error?.message ?? "Could not create Drive folder.");
  }
  return json.id;
}

async function ensureConsultPlansFolder(token: string, fetchImpl: FetchLike): Promise<string> {
  const existing = await findFolderId(token, fetchImpl);
  if (existing) return existing;
  return createFolder(token, fetchImpl);
}

async function moveFileToFolder(input: {
  token: string;
  fetchImpl: FetchLike;
  fileId: string;
  folderId: string;
}): Promise<void> {
  const response = await input.fetchImpl(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(input.fileId)}?addParents=${encodeURIComponent(input.folderId)}&fields=id`,
    {
      method: "PATCH",
      headers: { Authorization: `Bearer ${input.token}` },
    }
  );
  const json = (await response.json()) as { error?: { message?: string } };
  if (!response.ok) {
    if (driveScopeError(response, json)) throw new GoogleDriveScopeError();
    throw new Error(json.error?.message ?? "Could not move plan doc into folder.");
  }
}

export async function createConsultPlanGoogleDoc(input: {
  title: string;
  blocks: PlanDocBlock[];
  fetchImpl?: FetchLike;
}): Promise<{ docId: string; url: string }> {
  if (googleDriveMockEnabled()) {
    const docId = `mock-doc-${input.title.replace(/\s+/g, "-").slice(0, 40)}`;
    return { docId, url: googleDocEditUrl(docId) };
  }
  return withDriveAccess(async (token, fetchImpl) => {
    const folderId = await ensureConsultPlansFolder(token, fetchImpl);
    const createResponse = await fetchImpl("https://docs.googleapis.com/v1/documents", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ title: input.title }),
    });
    const created = (await createResponse.json()) as { documentId?: string; error?: { message?: string; errors?: Array<{ reason?: string }> } };
    if (!createResponse.ok || !created.documentId) {
      if (driveScopeError(createResponse, created)) throw new GoogleDriveScopeError();
      throw new Error(created.error?.message ?? "Could not create Google Doc.");
    }
    const docId = created.documentId;
    const batchResponse = await fetchImpl(
      `https://docs.googleapis.com/v1/documents/${encodeURIComponent(docId)}:batchUpdate`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ requests: buildDocsInsertRequests(input.blocks) }),
      }
    );
    const batchJson = (await batchResponse.json()) as { error?: { message?: string } };
    if (!batchResponse.ok) {
      if (driveScopeError(batchResponse, batchJson)) throw new GoogleDriveScopeError();
      throw new Error(batchJson.error?.message ?? "Could not write Google Doc content.");
    }
    await moveFileToFolder({ token, fetchImpl, fileId: docId, folderId });
    return { docId, url: googleDocEditUrl(docId) };
  }, input.fetchImpl);
}

async function documentEndIndex(docId: string, token: string, fetchImpl: FetchLike): Promise<number> {
  const response = await fetchImpl(`https://docs.googleapis.com/v1/documents/${encodeURIComponent(docId)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const json = (await response.json()) as {
    body?: { content?: Array<{ endIndex?: number }> };
    error?: { message?: string };
  };
  if (!response.ok) {
    if (driveScopeError(response, json)) throw new GoogleDriveScopeError();
    throw new Error(json.error?.message ?? "Could not read Google Doc.");
  }
  const content = json.body?.content ?? [];
  const end = content.at(-1)?.endIndex;
  return typeof end === "number" && end > 1 ? end - 1 : 1;
}

export async function updateConsultPlanGoogleDoc(input: {
  docId: string;
  blocks: PlanDocBlock[];
  fetchImpl?: FetchLike;
}): Promise<{ docId: string; url: string }> {
  if (googleDriveMockEnabled()) {
    return { docId: input.docId, url: googleDocEditUrl(input.docId) };
  }
  return withDriveAccess(async (token, fetchImpl) => {
    const endIndex = await documentEndIndex(input.docId, token, fetchImpl);
    const requests: unknown[] = [];
    if (endIndex > 1) {
      requests.push({
        deleteContentRange: {
          range: { startIndex: 1, endIndex },
        },
      });
    }
    requests.push(...buildDocsInsertRequests(input.blocks));
    const response = await fetchImpl(
      `https://docs.googleapis.com/v1/documents/${encodeURIComponent(input.docId)}:batchUpdate`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ requests }),
      }
    );
    const json = (await response.json()) as { error?: { message?: string } };
    if (!response.ok) {
      if (driveScopeError(response, json)) throw new GoogleDriveScopeError();
      throw new Error(json.error?.message ?? "Could not update Google Doc.");
    }
    return { docId: input.docId, url: googleDocEditUrl(input.docId) };
  }, input.fetchImpl);
}