import { NextRequest, NextResponse } from "next/server";
import { scheduleAssessmentSubmissionResultsSave } from "@/lib/assessment-submissions-store";
import { isAssessmentId } from "@/lib/consult-intake";
import {
  readResultsRecord,
  saveResultsPriorities,
  saveResultsSystems,
  type StoredPriorities,
} from "@/lib/results-record";
import { readSystemsAnswers } from "@/lib/systems-data";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function readPriorities(source: Record<string, unknown>): StoredPriorities | null {
  const raw = source.priorities;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const record = raw as Record<string, unknown>;
  const outcomes = Array.isArray(record.outcomes)
    ? record.outcomes.map((item) => String(item).trim()).filter(Boolean)
    : [];
  const outcomeOther =
    typeof record.outcomeOther === "string" ? record.outcomeOther.trim() : "";
  const timeline = typeof record.timeline === "string" ? record.timeline.trim() : "";
  const interest = typeof record.interest === "string" ? record.interest.trim() : "";
  if (!outcomes.length && !outcomeOther && !timeline && !interest) return null;
  return {
    outcomes,
    outcomeOther,
    timeline,
    interest: interest || undefined,
  };
}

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
  const priorities = readPriorities(source);
  if (!systems && !priorities) return NextResponse.json({ ok: false }, { status: 400 });

  if (systems) await saveResultsSystems(submissionId, systems);
  if (priorities) await saveResultsPriorities(submissionId, priorities);

  scheduleAssessmentSubmissionResultsSave(submissionId, {
    ...(priorities ? { priorities } : {}),
    ...(systems ? { systems } : {}),
  });

  return NextResponse.json({ ok: true });
}