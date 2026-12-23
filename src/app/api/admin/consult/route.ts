import { NextRequest, NextResponse } from "next/server";
import { adminApiGate } from "@/lib/admin-api-gate";
import { isAssessmentId } from "@/lib/consult-intake";
import { getConsultStore } from "@/lib/consult-store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const blocked = adminApiGate(request, "Admin consult read");
  if (blocked) return blocked;

  const assessmentId = request.nextUrl.searchParams.get("assessmentId")?.trim() ?? "";
  if (!isAssessmentId(assessmentId)) {
    return NextResponse.json({ ok: false, error: "A valid assessmentId is required." }, { status: 400 });
  }

  const record = await getConsultStore().getByAssessmentId(assessmentId);
  if (!record) {
    return NextResponse.json({ ok: false, error: "Consult not found." }, { status: 404 });
  }

  const syncStatus = record.commandCenterSyncStatus?.trim() || null;
  return NextResponse.json({
    ok: true,
    consult: {
      assessmentId: record.assessmentId,
      email: record.email,
      customerName: record.customerName,
      paidAt: record.paidAt,
      amountCents: record.amountCents,
      stripeSessionId: record.stripeSessionId,
      commandCenterSyncStatus: syncStatus,
      commandCenterSyncError: record.commandCenterSyncError?.trim() || null,
      canResyncEnrollment: syncStatus === "failed" && Boolean(record.paidAt),
    },
  });
}