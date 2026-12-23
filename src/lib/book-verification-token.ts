import { createHash, createHmac, randomInt, timingSafeEqual } from "node:crypto";
import type { BookingTopic } from "@/lib/booking-topics";
import type { EmployeeBand } from "@/lib/employee-band";

export const BOOK_VERIFICATION_TTL_MS = 10 * 60 * 1000;

export type BookVerificationPayload = {
  name: string;
  company: string;
  email: string;
  employeeBand: EmployeeBand;
  topic: BookingTopic;
  notes: string;
  slotStart: string;
  slotEnd: string;
};

type TokenBody = {
  exp: number;
  codeHash: string;
  payload: BookVerificationPayload;
};

type EnvMap = Record<string, string | undefined>;

export function bookVerificationSigningKey(env: EnvMap = process.env): Buffer {
  const raw =
    env.BOOK_VERIFICATION_SECRET?.trim() ||
    env.RESEND_API_KEY?.trim() ||
    env.GOOGLE_CALENDAR_TOKEN_KEY?.trim() ||
    "scalemaker-hr-book-verification-dev";
  return createHash("sha256").update(raw).digest();
}

function hashVerificationCode(code: string, key: Buffer): string {
  return createHmac("sha256", key).update(`book-code:${code}`).digest("base64url");
}

export function generateBookVerificationCode(): string {
  return String(randomInt(100_000, 1_000_000));
}

export function issueBookVerificationToken(
  payload: BookVerificationPayload,
  code: string,
  env: EnvMap = process.env,
  nowMs = Date.now()
): string {
  const key = bookVerificationSigningKey(env);
  const body: TokenBody = {
    exp: nowMs + BOOK_VERIFICATION_TTL_MS,
    codeHash: hashVerificationCode(code, key),
    payload,
  };
  const encoded = Buffer.from(JSON.stringify(body), "utf8").toString("base64url");
  const sig = createHmac("sha256", key).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifyBookVerificationToken(
  token: string,
  code: string,
  env: EnvMap = process.env,
  nowMs = Date.now()
): { ok: true; payload: BookVerificationPayload } | { ok: false; error: string } {
  const trimmed = token.trim();
  const dot = trimmed.lastIndexOf(".");
  if (dot <= 0) return { ok: false, error: "Invalid verification session." };
  const encoded = trimmed.slice(0, dot);
  const sig = trimmed.slice(dot + 1);
  const key = bookVerificationSigningKey(env);
  const expectedSig = createHmac("sha256", key).update(encoded).digest("base64url");
  const sigA = Buffer.from(sig);
  const sigB = Buffer.from(expectedSig);
  if (sigA.length !== sigB.length || !timingSafeEqual(sigA, sigB)) {
    return { ok: false, error: "Invalid verification session." };
  }

  let parsed: TokenBody;
  try {
    parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as TokenBody;
  } catch {
    return { ok: false, error: "Invalid verification session." };
  }

  if (typeof parsed.exp !== "number" || nowMs > parsed.exp) {
    return { ok: false, error: "That code has expired. Start again to receive a new one." };
  }

  const normalizedCode = code.replace(/\D/g, "").trim();
  if (normalizedCode.length !== 6) {
    return { ok: false, error: "Enter the 6-digit code from your email." };
  }

  const codeHash = hashVerificationCode(normalizedCode, key);
  const hashA = Buffer.from(parsed.codeHash ?? "");
  const hashB = Buffer.from(codeHash);
  if (hashA.length !== hashB.length || !timingSafeEqual(hashA, hashB)) {
    return { ok: false, error: "That code does not match. Check the email and try again." };
  }

  if (!parsed.payload || typeof parsed.payload !== "object") {
    return { ok: false, error: "Invalid verification session." };
  }

  return { ok: true, payload: parsed.payload };
}