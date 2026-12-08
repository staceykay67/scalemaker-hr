/**
 * Local-only screenshots: booking confirmation, client event description, prep event description.
 * Uses the in-memory consult store and mocked Google Calendar. No production hosts.
 */
import { spawn } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { setTimeout as sleep } from "node:timers/promises";
import { chromium } from "playwright";
import { clientWalkthroughDescription, prepEventDescription, prepEventTitle } from "../src/lib/consult-prep-event";
import { formatAreaList, quotePlanAreas } from "../src/lib/plan-pricing";

const PORT = Number(process.env.SCREENSHOT_PORT || 43132);
const BASE = `http://127.0.0.1:${PORT}`;
const OUT = "/opt/cursor/artifacts";

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function card(title: string, body: string): string {
  return `<!DOCTYPE html><html><body style="margin:0;background:#f6f4ef;font-family:Georgia,serif;color:#1c1c1c;">
  <div style="max-width:640px;margin:24px;background:#fff;border:1px solid #e4e0d8;border-radius:12px;padding:20px;">
    <p style="margin:0;font-family:Arial,sans-serif;font-size:12px;letter-spacing:0.04em;color:#0b422c;">MOCK CALENDAR</p>
    <h1 style="font-size:20px;margin:8px 0 12px;">${escapeHtml(title)}</h1>
    <pre style="white-space:pre-wrap;font-family:Georgia,serif;line-height:1.5;margin:0;">${escapeHtml(body)}</pre>
  </div></body></html>`;
}

async function startServer() {
  const server = spawn("npx", ["next", "dev", "--turbopack", "--port", String(PORT)], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      NODE_ENV: "development",
      CONSULT_STORE: "memory",
      CONSULT_BOOKING_FIXTURES: "1",
      GOOGLE_CALENDAR_MOCK: "1",
      BOOKING_MIN_NOTICE_HOURS: "0",
    },
    stdio: "ignore",
  });
  for (let i = 0; i < 60; i += 1) {
    try {
      const response = await fetch(`${BASE}/`);
      if (response.ok) return server;
    } catch {
      // starting
    }
    await sleep(1000);
  }
  throw new Error("Dev server did not start.");
}

async function fillPrebook(page: import("playwright").Page) {
  await page.getByLabel("Legal business name").fill("Screenshot Client LLC");
  await page.getByLabel("Industry").fill("Professional services");
  await page.getByLabel("States and locations").fill("Arizona; One location");
  for (const label of ["Full-time", "Part-time", "Seasonal", "Contractors"]) {
    await page.getByLabel(label).fill("1");
  }
  await page.getByLabel("Who handles HR today?").fill("Owner");
  await page.getByLabel("About how many hours a week does that take?").fill("5");
  await page.getByLabel("What would a 90-day win look like?").fill("A written plan the owner can run.");
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const quoted = quotePlanAreas(["foundation", "leadership"]);
  if (!quoted.ok) throw new Error(quoted.error);
  const areas = formatAreaList(quoted.quote.areaNames);
  const clientDescription = clientWalkthroughDescription({
    assessmentId: "assessment-screenshot-prep",
    areaList: areas,
    callLabel: quoted.quote.callLabel,
  });
  const prepTitle = prepEventTitle("Screenshot Client LLC", areas);
  const prepDescription = prepEventDescription({
    assessmentId: "assessment-screenshot-prep",
    planDocUrl: "https://docs.google.com/document/d/mock-prep-doc/edit",
  });

  const browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage({ viewport: { width: 800, height: 520 } });
  await page.setContent(card("Client event (guests can see this)", clientDescription));
  await page.screenshot({ path: `${OUT}/consult-client-event-description.png`, fullPage: true });
  await page.setContent(card(prepTitle, prepDescription));
  await page.screenshot({ path: `${OUT}/consult-prep-event-description.png`, fullPage: true });

  const externalBase = process.env.SCREENSHOT_BASE?.replace(/\/$/, "");
  const server = externalBase ? null : await startServer();
  const base = externalBase || BASE;
  try {
    const seed = await fetch(`${base}/api/dev/seed-paid-consult`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        assessmentId: "assessment-screenshot-prep",
        sessionId: `cs_prep_screen_${Date.now().toString(36)}`,
      }),
    });
    if (!seed.ok) throw new Error(`Seed failed: ${seed.status}`);
    const body = (await seed.json()) as { bookUrl: string };
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(`${base}${body.bookUrl}`, { waitUntil: "networkidle" });
    await fillPrebook(page);
    await page.locator("button").filter({ hasText: /^\d{1,2}:/ }).first().click();
    await page.getByRole("button", { name: /^Book / }).click();
    const bookedHeading = page.getByRole("heading", { name: "You're booked" });
    await bookedHeading.waitFor();
    await page.getByText("A few more questions for your call").waitFor();
    await bookedHeading.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${OUT}/consult-booking-confirmation.png`, fullPage: false });
  } finally {
    server?.kill("SIGTERM");
    await browser.close();
  }
  console.log("Prep event screenshots saved to", OUT);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});