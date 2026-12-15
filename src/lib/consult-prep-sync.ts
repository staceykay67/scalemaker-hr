import { googleDocEditUrl, descriptionHasInternalPlanDoc, stripInternalPlanDocLines } from "@/lib/consult-plan-doc-format";
import { prepCompanyName, prepEventDescription, prepEventTitle } from "@/lib/consult-prep-event";
import { getConsultStore, type ConsultRecord } from "@/lib/consult-store";
import {
  createPrepCalendarEvent,
  deleteCalendarEvent,
  getCalendarEvent,
  patchCalendarEventDescription,
  patchCalendarEventTimes,
  type GoogleCalendarEventView,
} from "@/lib/google-calendar-client";
import { formatAreaList, quotePlanAreas } from "@/lib/plan-pricing";

export type PrepSyncResult = {
  checked: number;
  created: number;
  moved: number;
  deleted: number;
  stripped: number;
  errors: number;
};

function sameInstant(left: string | null | undefined, right: string | null | undefined): boolean {
  if (!left || !right) return false;
  const a = new Date(left).getTime();
  const b = new Date(right).getTime();
  return Number.isFinite(a) && a === b;
}

function planDocUrlFor(record: ConsultRecord): string | null {
  const id = record.planGoogleDocId?.trim();
  return id ? googleDocEditUrl(id) : null;
}

function prepCopy(record: ConsultRecord): { summary: string; description: string } {
  const quoted = quotePlanAreas(record.selectedAreas);
  const areas = quoted.ok ? formatAreaList(quoted.quote.areaNames) : record.selectedAreas.join(", ");
  return {
    summary: prepEventTitle(prepCompanyName(record, record.intake), areas),
    description: prepEventDescription({
      assessmentId: record.assessmentId,
      planDocUrl: planDocUrlFor(record),
    }),
  };
}

async function ensurePrepEvent(
  record: ConsultRecord,
  client: GoogleCalendarEventView
): Promise<string | null> {
  if (!client.start || !client.end) return record.prepEventId;
  const existingId = record.prepEventId?.trim() ?? "";
  if (existingId) {
    const prep = await getCalendarEvent(existingId);
    if (prep && prep.status !== "cancelled") return existingId;
  }
  const copy = prepCopy(record);
  const created = await createPrepCalendarEvent({
    start: new Date(client.start).toISOString(),
    end: new Date(client.end).toISOString(),
    summary: copy.summary,
    description: copy.description,
    assessmentId: record.assessmentId,
  });
  await getConsultStore().savePrepEventId(record.assessmentId, created.id);
  return created.id;
}

export async function reconcileConsultPrepEvents(): Promise<PrepSyncResult> {
  const result: PrepSyncResult = {
    checked: 0,
    created: 0,
    moved: 0,
    deleted: 0,
    stripped: 0,
    errors: 0,
  };
  const store = getConsultStore();
  const records = await store.listBookedWithCalendarEvent();
  for (const record of records) {
    const clientId = record.bookingEventId?.trim();
    if (!clientId) continue;
    result.checked += 1;
    try {
      const client = await getCalendarEvent(clientId);
      const gone = !client || client.status === "cancelled";
      if (gone) {
        if (record.prepEventId) {
          await deleteCalendarEvent(record.prepEventId);
          await store.savePrepEventId(record.assessmentId, null);
          result.deleted += 1;
        }
        continue;
      }

      if (descriptionHasInternalPlanDoc(client.description)) {
        await patchCalendarEventDescription({
          eventId: client.id,
          description: stripInternalPlanDocLines(client.description),
        });
        result.stripped += 1;
      }

      const hadPrep = Boolean(record.prepEventId?.trim());
      const prepId = await ensurePrepEvent(record, client);
      if (!hadPrep && prepId) result.created += 1;
      if (!prepId || !client.start || !client.end) continue;

      const start = new Date(client.start).toISOString();
      const end = new Date(client.end).toISOString();
      if (!sameInstant(record.bookingStart, start)) {
        await store.updateBookingStart(record.assessmentId, start);
      }
      const prep = await getCalendarEvent(prepId);
      if (!prep || prep.status === "cancelled") continue;
      if (!sameInstant(prep.start, start) || !sameInstant(prep.end, end)) {
        await patchCalendarEventTimes({ eventId: prepId, start, end });
        result.moved += 1;
      }
    } catch (error) {
      result.errors += 1;
      console.warn(
        `Prep calendar sync failed for ${record.assessmentId}: ${
          error instanceof Error ? error.name : "Error"
        }`
      );
    }
  }
  return result;
}
