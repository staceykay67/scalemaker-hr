import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { buildGoogleConnectUrl, hasGoogleOAuthClient } from "@/lib/google-calendar-client";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const STATE_COOKIE = "google_cal_oauth_state";

export async function GET(request: NextRequest) {
  const secret = process.env.GOOGLE_CALENDAR_ADMIN_SECRET?.trim();
  const provided = request.nextUrl.searchParams.get("secret")?.trim() ?? "";
  if (!secret || provided !== secret) {
    return NextResponse.json({ ok: false, error: "Not authorized." }, { status: 403 });
  }
  if (!hasGoogleOAuthClient()) {
    return NextResponse.json({ ok: false, error: "Google OAuth is not configured." }, { status: 503 });
  }
  if (!process.env.GOOGLE_CALENDAR_TOKEN_KEY?.trim()) {
    return NextResponse.json({ ok: false, error: "GOOGLE_CALENDAR_TOKEN_KEY is not set." }, { status: 503 });
  }

  const nonce = randomBytes(16).toString("hex");
  const state = createHash("sha256").update(`${secret}:${nonce}`).digest("hex");
  const cookieStore = await cookies();
  cookieStore.set(STATE_COOKIE, nonce, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });
  const url = buildGoogleConnectUrl(request.nextUrl.origin, state);
  return NextResponse.redirect(url);
}