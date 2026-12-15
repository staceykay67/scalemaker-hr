import { lookup } from "node:dns/promises";
import { isBlockedHostname, isPrivateAddress, normalizeCompanyWebsite } from "@/lib/company-website";

const MAX_BYTES = 1_000_000;
const MAX_REDIRECTS = 3;
const TEXT_LIMIT = 20_000;

export type HostLookup = (hostname: string) => Promise<string[]>;

let lookupOverride: HostLookup | null = null;

export function setPublicPageLookupForTests(fn: HostLookup | null) {
  lookupOverride = fn;
}

async function defaultLookup(hostname: string): Promise<string[]> {
  const records = await lookup(hostname, { all: true, verbatim: true });
  return records.map((record) => record.address);
}

export function htmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#39;/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, TEXT_LIMIT);
}

async function assertPublic(url: URL, lookupHost: HostLookup): Promise<string | null> {
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return "Only a public http or https website can be read.";
  }
  if (url.username || url.password || isBlockedHostname(url.hostname)) {
    return "That website address is not public.";
  }
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (isPrivateAddress(host)) return "That website address is not public.";
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(":")) return null;
  let addresses: string[] = [];
  try {
    addresses = await lookupHost(host);
  } catch {
    return "The company website could not be found.";
  }
  if (addresses.length === 0 || addresses.some((address) => isPrivateAddress(address))) {
    return "That website address is not public.";
  }
  return null;
}

async function readLimited(response: Response): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (total < MAX_BYTES) {
    const step = await reader.read();
    if (step.done) break;
    const piece = step.value;
    const room = MAX_BYTES - total;
    chunks.push(piece.byteLength > room ? piece.slice(0, room) : piece);
    total += Math.min(piece.byteLength, room);
    if (piece.byteLength > room) {
      await reader.cancel();
      break;
    }
  }
  return new TextDecoder().decode(Buffer.concat(chunks.map((chunk) => Buffer.from(chunk))));
}

export async function fetchPublicPageText(
  raw: string,
  options?: { fetchImpl?: typeof fetch; lookupHost?: HostLookup; timeoutMs?: number }
): Promise<{ ok: true; text: string; url: string } | { ok: false; reason: string }> {
  const normalized = normalizeCompanyWebsite(raw);
  if (!normalized.ok) return { ok: false, reason: normalized.error };
  if (!normalized.url) return { ok: false, reason: "No company website was provided." };
  const fetchImpl = options?.fetchImpl ?? fetch;
  const lookupHost = options?.lookupHost ?? lookupOverride ?? defaultLookup;
  const timeoutMs = options?.timeoutMs ?? 10_000;
  return follow(new URL(normalized.url), fetchImpl, lookupHost, timeoutMs, 0);
}

async function follow(
  url: URL,
  fetchImpl: typeof fetch,
  lookupHost: HostLookup,
  timeoutMs: number,
  redirects: number
): Promise<{ ok: true; text: string; url: string } | { ok: false; reason: string }> {
  const blocked = await assertPublic(url, lookupHost);
  if (blocked) return { ok: false, reason: blocked };
  let response: Response;
  try {
    response = await fetchImpl(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(timeoutMs),
      headers: { accept: "text/html,text/plain;q=0.9,*/*;q=0.1" },
    });
  } catch {
    return { ok: false, reason: "The company website could not be read." };
  }

  if (response.status >= 300 && response.status < 400) {
    const location = response.headers.get("location");
    if (!location || redirects >= MAX_REDIRECTS) {
      return { ok: false, reason: "The company website could not be read." };
    }
    let next: URL;
    try {
      next = new URL(location, url);
    } catch {
      return { ok: false, reason: "The company website could not be read." };
    }
    return follow(next, fetchImpl, lookupHost, timeoutMs, redirects + 1);
  }

  if (!response.ok) return { ok: false, reason: "The company website could not be read." };
  const type = response.headers.get("content-type") ?? "";
  if (type && !/text\/|application\/xhtml|application\/xml|application\/json/i.test(type)) {
    return { ok: false, reason: "The company website did not return text." };
  }
  const body = await readLimited(response);
  const text = htmlToText(body);
  if (!text) return { ok: false, reason: "The company website did not include readable text." };
  return { ok: true, text, url: url.toString() };
}
