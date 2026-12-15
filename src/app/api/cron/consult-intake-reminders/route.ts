import { NextRequest, NextResponse } from "next/server";
import {
  reminderKindDue,
  sendIntakeReminderEmail,
} from "@/lib/consult-intake-reminders";
import { getConsultStore } from "@/lib/consult-store";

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
    console.warn("Consult intake reminder cron refused: CRON_SECRET is not set.");
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }
  if (!authorized(request)) {
    console.warn("Consult intake reminder cron refused: invalid or missing credentials.");
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }

  const origin = request.nextUrl.origin.replace(/\/$/, "");
  const now = new Date();
  const store = getConsultStore();
  const records = await store.listBookedIncompleteIntake();
  const sent: Array<{ assessmentId: string; kind: "72h" | "24h" }> = [];

  for (const record of records) {
    const kind = reminderKindDue(record, now);
    if (!kind) continue;
    const result = await sendIntakeReminderEmail(record, { origin });
    if (!result.ok) continue;
    await store.markIntakeReminderSent(record.assessmentId, kind);
    sent.push({ assessmentId: record.assessmentId, kind });
  }

  return NextResponse.json({ ok: true, checked: records.length, sent });
}