import { NextRequest, NextResponse } from "next/server";
import { isAssessmentId } from "@/lib/consult-intake";
import { readResultsRecord } from "@/lib/results-record";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const submission = request.nextUrl.searchParams.get("submission")?.trim() ?? "";
  if (!isAssessmentId(submission)) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const record = await readResultsRecord(submission);
  if (!record) return NextResponse.json({ ok: false }, { status: 404 });
  return NextResponse.json({ ok: true, record });
}
