import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { exchangeGoogleAuthCode, GoogleCalendarConnectError } from "@/lib/google-calendar-client";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const STATE_COOKIE = "google_cal_oauth_state";

function publicConnectError(error: unknown): string {
  if (error instanceof GoogleCalendarConnectError) return error.message;
  return "Could not save Google credentials.";
}

export async function GET(request: NextRequest) {
  const secret = process.env.GOOGLE_CALENDAR_ADMIN_SECRET?.trim();
  if (!secret) {
    return NextResponse.json({ ok: false, error: "Admin secret is not configured." }, { status: 503 });
  }

  const error = request.nextUrl.searchParams.get("error");
  if (error) {
    return NextResponse.json({ ok: false, error: "Google authorization was denied." }, { status: 400 });
  }

  const code = request.nextUrl.searchParams.get("code")?.trim() ?? "";
  const state = request.nextUrl.searchParams.get("state")?.trim() ?? "";
  const cookieStore = await cookies();
  const nonce = cookieStore.get(STATE_COOKIE)?.value ?? "";
  cookieStore.delete(STATE_COOKIE);

  const expected = nonce ? createHash("sha256").update(`${secret}:${nonce}`).digest("hex") : "";
  if (!code || !state || state !== expected) {
    return NextResponse.json({ ok: false, error: "Invalid OAuth state." }, { status: 400 });
  }

  try {
    await exchangeGoogleAuthCode({ code, origin: request.nextUrl.origin });
    return new NextResponse(
      "<!DOCTYPE html><html><body><p>Google Calendar connected. You can close this window.</p></body></html>",
      { headers: { "content-type": "text/html; charset=utf-8" } }
    );
  } catch (caught) {
    const message = publicConnectError(caught);
    console.error("Google Calendar connect failed:", message);
    return NextResponse.json({ ok: false, error: message }, { status: 502 });
  }
}
