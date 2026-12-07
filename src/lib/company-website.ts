/** Public-website checks that do not resolve DNS. Safe to import from client code. */

export function isPrivateAddress(address: string): boolean {
  const ip = address.toLowerCase().split("%")[0];
  if (ip.startsWith("::ffff:")) return isPrivateAddress(ip.slice("::ffff:".length));
  if (ip === "::" || ip === "::1") return true;

  const dotted = ip.split(".");
  if (dotted.length === 4 && dotted.every((part) => /^\d{1,3}$/.test(part))) {
    const parts = dotted.map((part) => Number(part));
    if (parts.some((part) => part > 255)) return true;
    const [a, b, c] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a === 192 && b === 0 && (c === 0 || c === 2)) return true;
    if (a === 198 && (b === 18 || b === 19 || b === 51)) return true;
    if (a === 203 && b === 113) return true;
    if (a >= 224) return true;
    return false;
  }

  if (!ip.includes(":")) return false;
  const first = ip.split(":")[0] || "0";
  const value = Number.parseInt(first || "0", 16);
  if (Number.isNaN(value)) return true;
  if ((value & 0xfe00) === 0xfc00) return true;
  if ((value & 0xffc0) === 0xfe80) return true;
  return false;
}

export function isBlockedHostname(hostname: string): boolean {
  const host = hostname.replace(/^\[|\]$/g, "").toLowerCase().replace(/\.$/, "");
  if (!host) return true;
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) return true;
  if (host === "metadata.google.internal" || host.endsWith(".internal")) return true;
  if (isPrivateAddress(host)) return true;
  return false;
}

/** True when the field is worth checking on the server (has a plausible hostname). */
export function looksLikeCompanyWebsiteDomain(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length < 4 || /\s/.test(trimmed)) return false;
  const hostCandidate = trimmed.replace(/^https?:\/\//i, "").split("/")[0]?.split("?")[0] ?? "";
  if (!hostCandidate || hostCandidate.length < 4) return false;
  if (!hostCandidate.includes(".")) return false;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(hostCandidate)) return false;
  return /^[a-z0-9.-]+$/i.test(hostCandidate);
}

export function normalizeCompanyWebsite(
  value: string
): { ok: true; url: string } | { ok: false; error: string } {
  const trimmed = value.trim();
  if (!trimmed) return { ok: true, url: "" };
  if (trimmed.length > 200 || /\s/.test(trimmed)) {
    return { ok: false, error: "Enter a website like https://example.com." };
  }
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed) && !/^https?:\/\//i.test(trimmed)) {
    return { ok: false, error: "Enter a website that starts with http:// or https://." };
  }
  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let url: URL;
  try {
    url = new URL(withProtocol);
  } catch {
    return { ok: false, error: "Enter a website like https://example.com." };
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return { ok: false, error: "Enter a website that starts with http:// or https://." };
  }
  if (url.username || url.password || isBlockedHostname(url.hostname)) {
    return { ok: false, error: "Enter a public company website." };
  }
  return { ok: true, url: url.toString() };
}
