import { NextRequest, NextResponse } from "next/server";
import { adminApiGate } from "@/lib/admin-api-gate";
import { runCommandCenterEnrollmentSync } from "@/lib/command-center-enrollment";
import { isAssessmentId } from "@/lib/consult-intake";
import { getConsultStore } from "@/lib/consult-store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const blocked = adminApiGate(request, "Admin enrollment resync");
  if (blocked) return blocked;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Request body is missing." }, { status: 400 });
  }
  const source = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const assessmentId = typeof source.assessmentId === "string" ? source.assessmentId.trim() : "";
  if (!isAssessmentId(assessmentId)) {
    return NextResponse.json({ ok: false, error: "A valid assessmentId is required." }, { status: 400 });
  }

  const store = getConsultStore();
  const record = await store.getByAssessmentId(assessmentId);
  if (!record) {
    return NextResponse.json({ ok: false, error: "Consult not found." }, { status: 404 });
  }
  if (!record.paidAt) {
    return NextResponse.json({ ok: false, error: "Consult is not paid yet." }, { status: 409 });
  }
  if (record.commandCenterSyncStatus !== "failed") {
    return NextResponse.json(
      { ok: false, error: "Enrollment resync is only available when sync status is failed." },
      { status: 409 }
    );
  }

  await runCommandCenterEnrollmentSync(store, record);
  const updated = await store.getByAssessmentId(assessmentId);
  return NextResponse.json({
    ok: true,
    commandCenterSyncStatus: updated?.commandCenterSyncStatus ?? null,
    commandCenterSyncError: updated?.commandCenterSyncError ?? null,
  });
}