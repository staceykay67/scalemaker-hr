import { NextRequest, NextResponse } from "next/server";
import { isAssessmentId } from "@/lib/consult-intake";
import { readResultsRecord, saveResultsSystems } from "@/lib/results-record";
import { readSystemsAnswers } from "@/lib/systems-data";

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

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const source = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const submissionId = typeof source.submissionId === "string" ? source.submissionId.trim() : "";
  if (!isAssessmentId(submissionId)) return NextResponse.json({ ok: false }, { status: 400 });
  const systems = readSystemsAnswers(source.systems);
  if (!systems) return NextResponse.json({ ok: false }, { status: 400 });
  await saveResultsSystems(submissionId, systems);
  return NextResponse.json({ ok: true });
}
