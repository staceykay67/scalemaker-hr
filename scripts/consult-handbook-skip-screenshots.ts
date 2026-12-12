/**
 * Local-only screenshots: handbook skip button, successful skip submit, validation highlight.
 */
import { spawn } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { setTimeout as sleep } from "node:timers/promises";
import { chromium } from "playwright";

const PORT = Number(process.env.SCREENSHOT_PORT || 43130);
const BASE = `http://127.0.0.1:${PORT}`;
const OUT = "/opt/cursor/artifacts";

async function startServer() {
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    NODE_ENV: "development",
    CONSULT_STORE: "memory",
    CONSULT_BOOKING_FIXTURES: "1",
    GOOGLE_CALENDAR_MOCK: "1",
    BOOKING_MIN_NOTICE_HOURS: "0",
  };
  const server = spawn("npx", ["next", "dev", "--turbopack", "--port", String(PORT)], {
    cwd: process.cwd(),
    env,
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

async function seed(sessionId: string, assessmentId: string) {
  const response = await fetch(`${BASE}/api/dev/seed-paid-consult`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ sessionId, assessmentId }),
  });
  if (!response.ok) throw new Error(`Seed failed: ${response.status}`);
  return response.json() as Promise<{ bookUrl: string }>;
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

async function fillRemainingBeforeHandbook(page: import("playwright").Page) {
  const tools = page.getByLabel("Payroll, HRis, and time tools in use");
  if (await tools.count()) {
    await tools.fill("QuickBooks and spreadsheets");
  }
  await page.getByLabel("How many people left in the last 12 months?").fill("3");
  await page.getByLabel("Roles that turn over most").fill("Field leads");
  await page.getByLabel("Open or hard-to-fill roles").fill("One lead role");
  await page.getByLabel("Hiring plans for the next 12 months").fill("One hire this year");
}

async function fillRemainingAfterHandbook(page: import("playwright").Page) {
  await page.locator('[data-intake-field="jobDescriptions"] input[value="no"]').check();
  await page.getByLabel("How often do managers hold 1:1s?").fill("Monthly");
  await page.getByLabel("How often do performance reviews happen?").fill("Annually");
  await page.getByLabel("Who inside the company will own the work?").fill("Owner");
  await page.getByLabel("How many hours can those owners give?").fill("3 hours a week");
}

async function bookConsult(page: import("playwright").Page, bookUrl: string) {
  await page.goto(bookUrl, { waitUntil: "networkidle" });
  await fillPrebook(page);
  const slot = page.locator("button").filter({ hasText: /^\d{1,2}:/ }).first();
  await slot.click();
  await page.getByRole("button", { name: /^Book / }).click();
  await page.waitForSelector("text=You're booked");
  await page.waitForSelector("text=A few more questions for your call");
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const server = await startServer();
  const browser = await chromium.launch({ channel: "chrome" });
  const runId = Date.now().toString(36);

  try {
    const sessionId = `cs_handbook_skip_${runId}`;
    const assessmentId = `assessment-handbook-${runId}`;
    const seedBody = await seed(sessionId, assessmentId);
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

    await bookConsult(page, `${BASE}${seedBody.bookUrl}`);
    await fillRemainingBeforeHandbook(page);
    await page.locator('[data-intake-field="handbook"] input[value="yes"]').check();
    await page.getByRole("button", { name: "Skip" }).first().waitFor();
    await page.locator('[data-intake-field="handbookUpdated"]').scrollIntoViewIfNeeded();
    await sleep(200);
    await page.screenshot({ path: `${OUT}/consult-handbook-skip-button.png` });

    await fillRemainingAfterHandbook(page);
    await page.getByRole("button", { name: "Skip" }).first().click();
    await page.getByRole("button", { name: "Send answers" }).click();
    await page.waitForSelector("text=Thank you. We have your updated answers");
    await page.screenshot({ path: `${OUT}/consult-handbook-after-skip-submit.png`, fullPage: true });

    const sessionId2 = `cs_handbook_err_${runId}`;
    const assessmentId2 = `assessment-handbook-err-${runId}`;
    const seed2 = await seed(sessionId2, assessmentId2);
    const errorPage = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    await bookConsult(errorPage, `${BASE}${seed2.bookUrl}`);
    await fillRemainingBeforeHandbook(errorPage);
    await fillRemainingAfterHandbook(errorPage);
    await errorPage.locator('[data-intake-field="handbook"] input[value="yes"]').check();
    await errorPage.getByRole("button", { name: "Send answers" }).click();
    await errorPage.getByText("Enter when the handbook was last updated").waitFor();
    await errorPage.locator('[data-intake-field="handbookUpdated"] input[aria-invalid="true"]').waitFor();
    await errorPage.locator('[data-intake-field="handbookUpdated"]').scrollIntoViewIfNeeded();
    await sleep(300);
    await errorPage.screenshot({ path: `${OUT}/consult-handbook-validation-highlight.png` });

    await browser.close();
    console.log("Handbook skip screenshots saved to", OUT);
  } finally {
    server.kill("SIGTERM");
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});