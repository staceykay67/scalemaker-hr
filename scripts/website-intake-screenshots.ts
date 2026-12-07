import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { setTimeout as sleep } from "node:timers/promises";
import { chromium } from "playwright";
import { sampleIntake } from "../src/lib/consult-intake";
import { staceyDraftMessage } from "../src/lib/plan-mail";

const PORT = Number(process.env.SCREENSHOT_PORT || 43129);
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

async function seed(sessionId: string) {
  const response = await fetch(`${BASE}/api/dev/seed-paid-consult`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      assessmentId: "assessment-screenshot-web",
      email: "screenshot@example.com",
      customerName: "Screenshot Client",
      sessionId,
    }),
  });
  if (!response.ok) throw new Error(`Seed failed: ${response.status}`);
  return response.json() as Promise<{ bookingPath?: string }>;
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const server = await startServer();
  const browser = await chromium.launch({ channel: "chrome" });

  try {
    const sessionId = `cs_screenshot_web_${Date.now()}`;
    const seedBody = await seed(sessionId);
    const bookUrl = `${BASE}${seedBody.bookingPath ?? `/assessment/consult/book?session_id=${sessionId}`}`;
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    await page.goto(bookUrl, { waitUntil: "networkidle" });

    await page.getByText("Company website").first().waitFor({ timeout: 20000 });
    await page.screenshot({ path: `${OUT}/consult-website-field-helper.png` });

    await page.getByRole("button", { name: "How we use it" }).click();
    await page.getByRole("dialog").getByRole("heading", { name: "How we use your website" }).waitFor();
    await page.screenshot({ path: `${OUT}/consult-website-how-we-use-popup.png` });
    await page.getByRole("button", { name: "Close" }).click();

    await page.locator('[data-slot="checkbox"][aria-label="We don\'t have a website"]').click();
    await sleep(300);
    await page.screenshot({ path: `${OUT}/consult-website-no-website-checked.png` });

    const email = staceyDraftMessage({
      assessmentId: "assessment-screenshot-web",
      customerEmail: "screenshot@example.com",
      draft: "Days 1-30\nKickoff.\nDays 31-60\nTrain.\nDays 61-90\nReview.",
      planDocUrl: "https://docs.google.com/document/d/mock-screenshot/edit",
      stage: "complete",
      companyName: "Screenshot Client",
      answers: sampleIntake({ website: "", noWebsite: true }),
    });
    await writeFile(`${OUT}/stacey-plan-draft-website-line.txt`, email.text, "utf8");
    const emailPage = await browser.newPage({ viewport: { width: 720, height: 520 } });
    await emailPage.setContent(
      `<!DOCTYPE html><html><body style="margin:0;background:#f6f4ef;padding:24px;">${email.html}</body></html>`
    );
    await emailPage.screenshot({ path: `${OUT}/stacey-plan-draft-website-line.png`, fullPage: true });

    await browser.close();
    console.log("Website intake screenshots saved to", OUT);
  } finally {
    server.kill("SIGTERM");
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});