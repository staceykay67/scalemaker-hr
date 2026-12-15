/**
 * Local-only Playwright screenshots for paid consult booking.
 * Uses mocked Google Calendar and in-memory consult store.
 */
import { spawn } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { setTimeout as sleep } from "node:timers/promises";
import { chromium } from "playwright";

const PORT = Number(process.env.SCREENSHOT_PORT || 43128);
const BASE = `http://127.0.0.1:${PORT}`;
const OUT = "/opt/cursor/artifacts";
const ROOT = new URL("..", import.meta.url).pathname;

async function startServer(extraEnv) {
  const env = { ...process.env, ...extraEnv, NODE_ENV: "development" };
  if (!extraEnv.GOOGLE_CALENDAR_MOCK) {
    delete env.GOOGLE_CALENDAR_MOCK;
  }
  const server = spawn("npx", ["next", "dev", "--turbopack", "--port", String(PORT)], {
    cwd: ROOT,
    env,
    stdio: "ignore",
  });
  await waitForServer();
  return server;
}

async function waitForServer() {
  for (let i = 0; i < 60; i += 1) {
    try {
      const response = await fetch(`${BASE}/`);
      if (response.ok) return;
    } catch {
      // still starting
    }
    await sleep(1000);
  }
  throw new Error("Dev server did not start.");
}

async function fillPrebookForm(target) {
  await target.getByLabel("Legal business name").fill("Screenshot Client LLC");
  await target.getByLabel("Industry").fill("Professional services");
  await target.getByLabel("States and locations").fill("Arizona; One location");
  for (const label of ["Full-time", "Part-time", "Seasonal", "Contractors"]) {
    await target.getByLabel(label).fill("1");
  }
  await target.getByLabel("Who handles HR today?").fill("Owner");
  await target.getByLabel("About how many hours a week does that take?").fill("5");
  await target.getByLabel("What would a 90-day win look like?").fill("A written plan the owner can run.");
}

async function seed(body) {
  const response = await fetch(`${BASE}/api/dev/seed-paid-consult`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    throw new Error(`Seed failed: ${response.status}`);
  }
  return response.json();
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

  const runId = Date.now().toString(36);
  const mockEnv = {
    CONSULT_STORE: "memory",
    CONSULT_BOOKING_FIXTURES: "1",
    GOOGLE_CALENDAR_MOCK: "1",
    BOOKING_MIN_NOTICE_HOURS: "0",
  };
  const server = await startServer(mockEnv);

  try {
    const unbooked = await seed({
      assessmentId: `assessment-shot-${runId}a`,
      sessionId: `cs_screen_unbooked_${runId}`,
    });
    const booked = await seed({
      assessmentId: `assessment-shot-${runId}b`,
      sessionId: `cs_screen_booked_${runId}`,
      booked: true,
    });

    await page.goto(`${BASE}${unbooked.successUrl}`, { waitUntil: "networkidle" });
    await page.waitForSelector("text=Thank you. Your plan is paid.", { timeout: 60000 });
    await page.getByRole("link", { name: /Pick your call time|Book your/ }).waitFor({ timeout: 60000 });
    await page.screenshot({ path: `${OUT}/success-before-booking.png`, fullPage: true });

    await page.goto(`${BASE}${unbooked.bookUrl}`, { waitUntil: "networkidle" });
    await page.waitForSelector("text=Book your walkthrough");
    await page.waitForSelector("text=Help us prepare for your call");
    await page.waitForSelector("text=Required");
    await page.getByRole("button", { name: "Select a time to book" }).waitFor();
    await page.screenshot({ path: `${OUT}/booking-desktop-required-markers.png`, fullPage: false });

    const mobile = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await mobile.goto(`${BASE}${unbooked.bookUrl}`, { waitUntil: "networkidle" });
    await mobile.waitForSelector("text=Help us prepare for your call");
    await mobile.waitForSelector("text=Required");
    await mobile.getByRole("button", { name: "Select a time to book" }).waitFor();
    await mobile.screenshot({ path: `${OUT}/booking-mobile-required-markers.png`, fullPage: false });

    const slotButton = page.locator("button").filter({ hasText: /^\d{1,2}:/ }).first();
    const slotButtonMobile = mobile.locator("button").filter({ hasText: /^\d{1,2}:/ }).first();
    if (await slotButton.count()) {
      await slotButton.click();
      await page.getByRole("button", { name: /^Book / }).waitFor();
      await page.getByRole("button", { name: /^Book / }).click();
      await page.getByRole("alert").first().waitFor({ timeout: 10000 });
      await page.screenshot({ path: `${OUT}/booking-desktop-inline-errors.png`, fullPage: false });

      await fillPrebookForm(page);
      if (await slotButtonMobile.count()) {
        await slotButtonMobile.click();
        await mobile.getByRole("button", { name: /^Book / }).waitFor();
        await fillPrebookForm(mobile);
        await mobile.getByRole("button", { name: /^Book / }).click();
      }
      await page.getByRole("button", { name: /^Book / }).click();
      await page.waitForSelector("text=You're booked");
      await page.waitForSelector("text=A few more questions for your call");
      await page.screenshot({
        path: `${OUT}/booking-confirmation-remaining-questions-desktop.png`,
        fullPage: false,
      });
      await page.screenshot({ path: `${OUT}/booking-confirmed.png`, fullPage: true });
    }
    await mobile.close();

    await page.goto(`${BASE}${booked.bookUrl}`, { waitUntil: "networkidle" });
    await page.waitForSelector("text=You're booked");
    await page.screenshot({ path: `${OUT}/revisit-after-booking.png`, fullPage: true });
  } finally {
    server.kill("SIGTERM");
  }

  const plainEnv = {
    CONSULT_STORE: "memory",
    CONSULT_BOOKING_FIXTURES: "1",
    BOOKING_MIN_NOTICE_HOURS: "0",
  };
  const serverPlain = await startServer(plainEnv);
  try {
    const disconnected = await seed({
      assessmentId: `assessment-shot-${runId}c`,
      sessionId: `cs_screen_nocal_${runId}`,
    });
    await page.goto(`${BASE}${disconnected.bookUrl}`, { waitUntil: "networkidle" });
    await page.waitForSelector("text=email you within one business day");
    await page.screenshot({ path: `${OUT}/booking-not-connected.png`, fullPage: true });
  } finally {
    serverPlain.kill("SIGTERM");
    await browser.close();
  }

  console.log("Screenshots saved to", OUT);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});