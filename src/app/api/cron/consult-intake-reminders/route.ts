import { NextRequest, NextResponse } from "next/server";
import {
  remindersDueForConsult,
  sendIntakeReminderEmail,
} from "@/lib/consult-intake-reminders";
import { getConsultStore } from "@/lib/consult-store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function authorized(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;
  const header = request.headers.get("authorization")?.trim() ?? "";
  if (header === `Bearer ${secret}`) return true;
  return request.headers.get("x-cron-secret")?.trim() === secret;
}

export async function GET(request: NextRequest) {
  if (!authorized(request)) {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }

  const origin = request.nextUrl.origin.replace(/\/$/, "");
  const now = new Date();
  const store = getConsultStore();
  const records = await store.listBookedIncompleteIntake();
  const sent: Array<{ assessmentId: string; kind: "72h" | "24h" }> = [];

  for (const record of records) {
    for (const kind of remindersDueForConsult(record, now)) {
      const result = await sendIntakeReminderEmail(record, { origin });
      if (!result.ok) continue;
      await store.markIntakeReminderSent(record.assessmentId, kind);
      sent.push({ assessmentId: record.assessmentId, kind });
    }
  }

  return NextResponse.json({ ok: true, checked: records.length, sent });
}