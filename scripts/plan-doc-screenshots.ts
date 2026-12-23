/**
 * Local-only PNG screenshots for consult plan Google Doc artifacts.
 */
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { sampleIntake } from "../src/lib/consult-intake";
import type { ConsultRecord } from "../src/lib/consult-store";
import {
  calendarPlanDocLine,
  consultPlanDocBlocks,
  consultPlanDocHtmlPreview,
  consultPlanDocTitle,
} from "../src/lib/consult-plan-doc-format";
import { staceyDraftMessage } from "../src/lib/plan-mail";

const OUT = "/opt/cursor/artifacts";
const ASSESSMENT_ID = "assessment-12345678";
const DOC_URL = "https://docs.google.com/document/d/mock-doc-artifact/edit";

const record: ConsultRecord = {
  assessmentId: ASSESSMENT_ID,
  email: "jordan@example.com",
  customerName: "Tester Company",
  groupId: null,
  companyAreasEncoded: null,
  stripeSessionId: "cs_screenshot",
  paidAt: "2026-12-04T20:00:00.000Z",
  bookingClickedAt: null,
  bookedAt: "2026-12-04T21:00:00.000Z",
  bookingStart: "2026-12-10T17:00:00.000Z",
  bookingEventId: "evt_mock",
  intake: null,
  intakeCompleteAt: null,
  intakeResumeToken: null,
  intakeReminder72hSentAt: null,
  intakeReminder24hSentAt: null,
  planGoogleDocId: "mock-doc-artifact",
  prepEventId: null,
  websiteUnreadableUrl: null,
  websiteUnreadableReason: null,
  selectedAreas: ["foundation", "leadership"],
  amountCents: 34900,
  platformId: null,
  approvedAt: null,
  platformSyncStatus: null,
  platformSyncError: null,
  commandCenterSyncStatus: null,
  commandCenterSyncError: null,
  createdAt: "2026-12-04T19:00:00.000Z",
  updatedAt: "2026-12-04T21:00:00.000Z",
};

async function screenshotHtml(page: import("playwright").Page, html: string, path: string, width = 900) {
  await page.setViewportSize({ width, height: 800 });
  await page.setContent(html, { waitUntil: "networkidle" });
  await page.screenshot({ path, fullPage: true });
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage();

  const answers = sampleIntake({ legalName: "Tester Company" });
  const documentTitle = consultPlanDocTitle(record, answers);
  const draftBody = [
    "Days 1-30",
    "Confirm priorities and document current hiring steps.",
    "Days 31-60",
    "Train managers on consistent 1:1s.",
    "Days 61-90",
    "Review turnover and update the handbook outline.",
  ].join("\n");
  const blocks = consultPlanDocBlocks({
    record,
    answers,
    draft: draftBody,
    areaNames: ["Foundation", "Leadership"],
  });
  await screenshotHtml(
    page,
    consultPlanDocHtmlPreview(blocks, { documentTitle }),
    `${OUT}/plan-doc-preview.png`
  );

  const completeEmail = staceyDraftMessage({
    assessmentId: ASSESSMENT_ID,
    customerEmail: record.email,
    draft: draftBody,
    planDocUrl: DOC_URL,
    stage: "complete",
    companyName: "Tester Company",
    answers: sampleIntake({ legalName: "Tester Company", website: "example.com" }),
  });
  const emailShell = `<!DOCTYPE html><html><body style="margin:0;background:#f6f4ef;padding:24px;">${completeEmail.html}</body></html>`;
  await screenshotHtml(page, emailShell, `${OUT}/stacey-plan-draft-complete-email.png`, 680);

  const calendarText = [
    `Scalemaker HR walkthrough - ${record.customerName}`,
    "",
    `Assessment ID: ${ASSESSMENT_ID}`,
    "Areas: Foundation, Leadership",
    "60-minute walkthrough",
    calendarPlanDocLine(DOC_URL),
  ]
    .filter(Boolean)
    .join("\n");
  const calendarHtml = `<!DOCTYPE html><html lang="en"><body style="margin:24px;font-family:Arial,sans-serif;font-size:14px;line-height:1.5;color:#1c1c1c;max-width:520px;">
<p style="font-weight:700;color:#0b422c;margin:0 0 12px;">Google Calendar event description</p>
<pre style="white-space:pre-wrap;font-family:Arial,sans-serif;background:#fff;border:1px solid #e4e0d8;border-radius:8px;padding:16px;margin:0;">${calendarText
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")}</pre></body></html>`;
  await screenshotHtml(page, calendarHtml, `${OUT}/calendar-event-description.png`, 560);

  await browser.close();
  console.log("Plan doc screenshots saved to", OUT);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});