import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Legacy endpoint removed: booking is at POST /api/consult/book. */
export async function POST() {
  return NextResponse.json(
    { ok: false, error: "Use the site booking page at /assessment/consult/book." },
    { status: 410 }
  );
}
