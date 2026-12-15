import { CONSULT_SITE_ORIGIN } from "@/lib/consult-copy";

export function followUpPathForToken(token: string): string {
  return `/assessment/consult/follow-up?t=${encodeURIComponent(token)}`;
}

export function followUpUrl(token: string, origin = CONSULT_SITE_ORIGIN): string {
  const base = origin.replace(/\/$/, "");
  return `${base}${followUpPathForToken(token)}`;
}