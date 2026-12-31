import { createHmac, timingSafeEqual } from "node:crypto";

export const ASSESSMENT_RESUME_TTL_MS = 30 * 24 * 60 * 60 * 1000;

type TokenBody = {
  sid: string;
  exp: number;
};

type EnvMap = Record<string, string | undefined>;

/** Prefer ASSESSMENT_RESUME_SECRET; reuse BOOK_VERIFICATION_SECRET when set. */
export function assessmentResumeSigningMaterial(env: EnvMap = process.env): string | null {
  const dedicated = env.ASSESSMENT_RESUME_SECRET?.trim();
  if (dedicated) return dedicated;
  const book = env.BOOK_VERIFICATION_SECRET?.trim();
  if (book) return book;
  return null;
}

export function assessmentResumeSigningConfigured(env: EnvMap = process.env): boolean {
  return assessmentResumeSigningMaterial(env) !== null;
}

function signingKey(env: EnvMap = process.env): Buffer | null {
  const raw = assessmentResumeSigningMaterial(env);
  if (!raw) return null;
  return createHmac("sha256", raw).update("assessment-resume-v1").digest();
}

export function issueAssessmentResumeToken(
  submissionId: string,
  env: EnvMap = process.env,
  nowMs = Date.now()
): string | null {
  const sid = submissionId.trim().slice(0, 80);
  if (!sid) return null;
  const key = signingKey(env);
  if (!key) return null;
  const body: TokenBody = {
    sid,
    exp: nowMs + ASSESSMENT_RESUME_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(body), "utf8").toString("base64url");
  const sig = createHmac("sha256", key).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}

export type VerifyAssessmentResumeResult =
  | { ok: true; submissionId: string }
  | { ok: false; reason: "invalid" | "expired" };

export function verifyAssessmentResumeToken(
  token: string,
  env: EnvMap = process.env,
  nowMs = Date.now()
): VerifyAssessmentResumeResult {
  const trimmed = token.trim();
  const dot = trimmed.lastIndexOf(".");
  if (dot <= 0) return { ok: false, reason: "invalid" };
  const encoded = trimmed.slice(0, dot);
  const sig = trimmed.slice(dot + 1);
  const key = signingKey(env);
  if (!key) return { ok: false, reason: "invalid" };
  const expectedSig = createHmac("sha256", key).update(encoded).digest("base64url");
  const sigA = Buffer.from(sig);
  const sigB = Buffer.from(expectedSig);
  if (sigA.length !== sigB.length || !timingSafeEqual(sigA, sigB)) {
    return { ok: false, reason: "invalid" };
  }

  let parsed: TokenBody;
  try {
    parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as TokenBody;
  } catch {
    return { ok: false, reason: "invalid" };
  }

  if (typeof parsed.sid !== "string" || !parsed.sid.trim()) {
    return { ok: false, reason: "invalid" };
  }
  if (typeof parsed.exp !== "number" || nowMs > parsed.exp) {
    return { ok: false, reason: "expired" };
  }

  return { ok: true, submissionId: parsed.sid.trim().slice(0, 80) };
}

export function assessmentResumeUrl(
  origin: string | undefined,
  token: string
): string {
  const base = (origin?.trim() || "http://127.0.0.1:43127").replace(/\/$/, "");
  const url = new URL("/assessment", base);
  url.searchParams.set("resume", token);
  return url.toString();
}