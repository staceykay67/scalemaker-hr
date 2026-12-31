import "server-only";
import { cookies } from "next/headers";
import {
  CONSULTANT_HOST_COOKIE,
  consultantHostCookieOptions,
  consultantHostTokenConfigured,
  issueConsultantHostCookieValue,
  validateConsultantHostToken,
  verifyConsultantHostCookieValue,
} from "@/lib/consultant-host-session";

export async function readConsultantHostModeEnabled(): Promise<boolean> {
  const store = await cookies();
  const value = store.get(CONSULTANT_HOST_COOKIE)?.value ?? "";
  return verifyConsultantHostCookieValue(value);
}

export async function establishConsultantHostFromToken(
  token: string | undefined | null
): Promise<"set" | "invalid" | "disabled" | "ignored"> {
  const trimmed = token?.trim() ?? "";
  if (!trimmed) return "ignored";
  if (!consultantHostTokenConfigured()) return "disabled";
  if (!validateConsultantHostToken(trimmed)) return "invalid";
  const store = await cookies();
  store.set(CONSULTANT_HOST_COOKIE, issueConsultantHostCookieValue(), consultantHostCookieOptions());
  return "set";
}