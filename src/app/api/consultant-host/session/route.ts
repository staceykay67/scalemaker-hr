import { NextRequest, NextResponse } from "next/server";
import { consultantHostTokenConfigured, isConsultantHostRequest } from "@/lib/consultant-host-session";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const enabled = consultantHostTokenConfigured();
  const active = enabled && isConsultantHostRequest(request);
  return NextResponse.json(
    { ok: true, enabled, active },
    { headers: { "Cache-Control": "no-store" } }
  );
}