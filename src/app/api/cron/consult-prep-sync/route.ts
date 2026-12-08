import { NextRequest, NextResponse } from "next/server";
import { reconcileConsultPrepEvents } from "@/lib/consult-prep-sync";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function cronSecret(): string {
  return process.env.CRON_SECRET?.trim() ?? "";
}

function authorized(request: NextRequest): boolean {
  const secret = cronSecret();
  if (!secret) return false;
  const header = request.headers.get("authorization")?.trim() ?? "";
  if (header === `Bearer ${secret}`) return true;
  return request.headers.get("x-cron-secret")?.trim() === secret;
}

export async function GET(request: NextRequest) {
  if (!cronSecret()) {
    console.warn("Consult prep sync refused: CRON_SECRET is not set.");
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }
  if (!authorized(request)) {
    console.warn("Consult prep sync refused: invalid or missing credentials.");
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }

  const result = await reconcileConsultPrepEvents();
  return NextResponse.json({ ok: true, ...result });
}
