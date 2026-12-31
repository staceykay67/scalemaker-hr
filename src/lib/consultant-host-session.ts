import { createHmac, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";

export const CONSULTANT_HOST_COOKIE = "smhr_consultant_host";
export const CONSULTANT_HOST_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24;

type HostSessionBody = {
  exp: number;
  v: 1;
};

type EnvMap = Record<string, string | undefined>;

function signingKey(env: EnvMap = process.env): Buffer {
  const raw =
    env.CONSULTANT_HOST_TOKEN?.trim() ||
    env.BOOK_VERIFICATION_SECRET?.trim() ||
    env.RESEND_API_KEY?.trim() ||
    "scalemaker-hr-consultant-host-dev";
  return createHmac("sha256", raw).update("consultant-host-cookie").digest();
}

export function consultantHostTokenConfigured(env: EnvMap = process.env): boolean {
  return Boolean(env.CONSULTANT_HOST_TOKEN?.trim());
}

export function validateConsultantHostToken(
  provided: string,
  env: EnvMap = process.env
): boolean {
  const expected = env.CONSULTANT_HOST_TOKEN?.trim() ?? "";
  if (!expected) return false;
  const token = provided.trim();
  if (!token) return false;
  const a = Buffer.from(token, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  try {
    return timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export function issueConsultantHostCookieValue(
  env: EnvMap = process.env,
  nowMs = Date.now()
): string {
  const body: HostSessionBody = {
    v: 1,
    exp: nowMs + CONSULTANT_HOST_COOKIE_MAX_AGE_SECONDS * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(body), "utf8").toString("base64url");
  const sig = createHmac("sha256", signingKey(env)).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifyConsultantHostCookieValue(
  value: string,
  env: EnvMap = process.env,
  nowMs = Date.now()
): boolean {
  if (!consultantHostTokenConfigured(env)) return false;
  const trimmed = value.trim();
  const dot = trimmed.lastIndexOf(".");
  if (dot <= 0) return false;
  const encoded = trimmed.slice(0, dot);
  const sig = trimmed.slice(dot + 1);
  const expectedSig = createHmac("sha256", signingKey(env)).update(encoded).digest("base64url");
  const sigA = Buffer.from(sig);
  const sigB = Buffer.from(expectedSig);
  if (sigA.length !== sigB.length || !timingSafeEqual(sigA, sigB)) {
    return false;
  }
  let parsed: HostSessionBody;
  try {
    parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as HostSessionBody;
  } catch {
    return false;
  }
  return parsed.v === 1 && typeof parsed.exp === "number" && nowMs <= parsed.exp;
}

export function readConsultantHostCookieFromHeader(cookieHeader: string | null): string | null {
  if (!cookieHeader) return null;
  const match = cookieHeader.match(new RegExp(`(?:^|; )${CONSULTANT_HOST_COOKIE}=([^;]*)`));
  if (!match?.[1]) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return null;
  }
}

export function isConsultantHostRequest(request: NextRequest, env: EnvMap = process.env): boolean {
  const raw = request.cookies.get(CONSULTANT_HOST_COOKIE)?.value ?? "";
  return verifyConsultantHostCookieValue(raw, env);
}

export function consultantHostCookieOptions(env: EnvMap = process.env) {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: CONSULTANT_HOST_COOKIE_MAX_AGE_SECONDS,
  };
}