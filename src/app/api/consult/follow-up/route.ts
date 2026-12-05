import { NextRequest, NextResponse } from "next/server";
import { mergeIntake, isRemainingIntakeComplete } from "@/lib/consult-intake-phases";
import { emptyIntake } from "@/lib/consult-intake";
import { getConsultStore } from "@/lib/consult-store";
import { readResultsRecord } from "@/lib/results-record";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("t")?.trim() ?? "";
  if (!token) {
    return NextResponse.json({ ok: false, error: "This link is not valid." }, { status: 400 });
  }
  const record = await getConsultStore().getByResumeToken(token);
  if (!record?.paidAt || !record.bookedAt) {
    return NextResponse.json({ ok: false, error: "This link is not valid." }, { status: 404 });
  }

  const stored = await readResultsRecord(record.assessmentId).catch(() => null);
  const values = mergeIntake(emptyIntake(), record.intake ?? {});
  const toolsFromAssessment = Boolean(stored?.systems);

  return NextResponse.json({
    ok: true,
    assessmentId: record.assessmentId,
    booked: true,
    bookingStart: record.bookingStart,
    intakeComplete: Boolean(record.intakeCompleteAt),
    values,
    toolsFromAssessment,
    remainingComplete: isRemainingIntakeComplete(values, { toolsOptional: toolsFromAssessment }),
  });
}