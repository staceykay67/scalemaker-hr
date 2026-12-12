import { spawn } from "node:child_process";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import { setTimeout as sleep } from "node:timers/promises";
import { chromium } from "playwright";
import { emptySharing } from "../src/lib/multi-company-data";
import { consultIntakeMessage, businessProfileEmailSubject } from "../src/lib/consult-notify";
import { sampleIntake } from "../src/lib/consult-intake";

const PORT = Number(process.env.SCREENSHOT_PORT || 43131);
const BASE = `http://127.0.0.1:${PORT}`;
const OUT = "/opt/cursor/artifacts";
const ERROR_LOG = `${OUT}/turnover-screenshots-error.txt`;

function resolveBookUrl(bookUrl: string): string {
  if (bookUrl.startsWith("http://") || bookUrl.startsWith("https://")) return bookUrl;
  if (bookUrl.startsWith("/")) return `${BASE}${bookUrl}`;
  return `${BASE}/${bookUrl}`;
}

async function startServer(multiCompany: boolean) {
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    NODE_ENV: "development",
    CONSULT_STORE: "memory",
    CONSULT_BOOKING_FIXTURES: "1",
    GOOGLE_CALENDAR_MOCK: "1",
    BOOKING_MIN_NOTICE_HOURS: "0",
    NEXT_PUBLIC_MULTI_COMPANY: multiCompany ? "1" : "0",
    MULTI_COMPANY_ENABLED: multiCompany ? "true" : "false",
  };
  const server = spawn("npx", ["next", "dev", "--turbopack", "--port", String(PORT)], {
    cwd: process.cwd(),
    env,
    stdio: "ignore",
  });
  for (let i = 0; i < 90; i += 1) {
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

async function seed(
  assessmentId: string,
  options?: {
    booked?: boolean;
    multiCompany?: boolean;
    profileEmployees?: string;
    intakeHeadcount?: { fullTime: string; partTime: string };
  }
) {
  const body: Record<string, unknown> = {
    sessionId: `cs_${assessmentId}`,
    assessmentId,
    booked: Boolean(options?.booked),
  };
  const resultsBase = {
    submissionId: assessmentId,
    likert: { q7: "agree", q8: "agree" },
    risks: [],
    firstName: "Screenshot",
    lastName: "Client",
    email: "screenshot@example.com",
    profile: options?.profileEmployees ? { employees: options.profileEmployees } : undefined,
  };
  if (options?.multiCompany) {
    body.resultsRecord = {
      ...resultsBase,
      multiCompany: {
        groupId: assessmentId,
        runsMultipleCompanies: "yes",
        companies: [
          {
            companyIndex: 0,
            name: "Alpha Holdings LLC",
            industry: "Retail",
            fullTime: "20",
            partTime: "0",
            states: "Arizona",
            locations: "One",
          },
          {
            companyIndex: 1,
            name: "Beta Services Inc",
            industry: "Professional services",
            fullTime: "10",
            partTime: "5",
            states: "Arizona",
            locations: "Two",
          },
        ],
        sharing: {
          ...emptySharing(),
          sharedDecisions: "yes",
          sharedHr: "yes",
          handbookByCompany: { "0": "yes", "1": "yes" },
          payrollByCompany: { "0": "yes", "1": "no" },
        },
        routing: {
          planCount: 1,
          mainCompanyIndex: 0,
          foldInCompanyIndexes: [1],
          someAnswersFlag: false,
          reason: "One combined plan",
          scopingCallOnly: false,
        },
      },
    };
  } else if (options?.profileEmployees) {
    body.resultsRecord = resultsBase;
  }
  if (options?.intakeHeadcount) {
    body.intake = {
      headcountFullTime: options.intakeHeadcount.fullTime,
      headcountPartTime: options.intakeHeadcount.partTime,
    };
  }
  const response = await fetch(`${BASE}/api/dev/seed-paid-consult`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`Seed failed: ${response.status}`);
  return (await response.json()) as { bookUrl: string };
}

async function fillPrebook(page: import("playwright").Page) {
  await page.getByLabel("Legal business name").fill("Screenshot Client LLC");
  await page.getByLabel("Industry").fill("Professional services");
  await page.getByLabel("States and locations").fill("Arizona; One location");
  await page.getByLabel("Full-time").fill("18");
  await page.getByLabel("Part-time").fill("6");
  await page.getByLabel("Seasonal").fill("0");
  await page.getByLabel("Contractors").fill("0");
  await page.getByLabel("Who handles HR today?").fill("Owner");
  await page.getByLabel("About how many hours a week does that take?").fill("5");
  await page.getByRole("radio", { name: "No" }).first().check();
  await page.getByLabel("What would a 90-day win look like?").fill("A written plan we can run.");
}

async function screenshotTurnoverBefore() {
  const html = `<!DOCTYPE html><html><body style="font-family:system-ui;padding:24px;max-width:480px;">
<label style="display:block;font-size:14px;font-weight:600;margin-bottom:8px;">Turnover over the last 12 months</label>
<textarea style="width:100%;min-height:80px;padding:12px;font-size:14px;border:1px solid #ccc;border-radius:8px;">About 15%</textarea>
</body></html>`;
  const browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage({ viewport: { width: 640, height: 420 } });
  await page.setContent(html, { waitUntil: "networkidle" });
  await page.screenshot({ path: `${OUT}/turnover-single-company-before.png` });
  await browser.close();
}

async function screenshotEmail() {
  const intake = sampleIntake({
    legalName: "Sample Co",
    industry: "Professional services",
    headcountFullTime: "18",
    headcountPartTime: "6",
    turnoverLeavers: "6",
    turnoverPercent: "25.0",
  });
  const message = consultIntakeMessage({
    assessmentId: "a49b0c58",
    email: "alex@sampleco.example",
    stripeSessionId: "cs_test_sample",
    answers: intake,
    scoresText: "HR Foundation and Compliance: 72%",
    systemsText: "Systems Score: 68: Getting by",
    prioritiesText: "Outcomes: Reduce turnover",
    draftNote: "A plan draft was emailed to Stacey only.",
    subjectOverride: businessProfileEmailSubject("a49b0c58", "Sample Co", false),
  });
  const browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage({ viewport: { width: 1100, height: 1400 } });
  await page.setContent(message.html, { waitUntil: "networkidle" });
  const turnoverBlock = page.getByText(/12-month turnover:/);
  await turnoverBlock.waitFor();
  const box = await turnoverBlock.boundingBox();
  if (!box) throw new Error("Could not locate turnover lines in business profile email.");
  await page.screenshot({
    path: `${OUT}/business-profile-email-turnover-count.png`,
    clip: {
      x: Math.max(0, box.x - 40),
      y: Math.max(0, box.y - 80),
      width: Math.min(1000, 980),
      height: Math.min(520, box.height + 360),
    },
  });
  await browser.close();
}

async function main() {
  await mkdir(OUT, { recursive: true });
  try {
    await unlink(ERROR_LOG);
  } catch {
    // no stale error log
  }

  await screenshotTurnoverBefore();
  await screenshotEmail();

  const server = await startServer(false);
  try {
    const singleId = "assessment-turnover01";
    const { bookUrl } = await seed(singleId, {
      booked: true,
      profileEmployees: "10 to 24",
      intakeHeadcount: { fullTime: "18", partTime: "6" },
    });
    const browser = await chromium.launch({ channel: "chrome" });
    const page = await browser.newPage({ viewport: { width: 900, height: 1200 } });
    await page.goto(resolveBookUrl(bookUrl), { waitUntil: "networkidle" });
    await page.waitForSelector("text=A few more questions for your call");
    const leaver = page.getByLabel("How many people left in the last 12 months?");
    await leaver.fill("6");
    await page.getByText(/About 25\.0% turnover/).waitFor();
    await page.locator('[data-intake-field="turnoverLeavers"]').screenshot({
      path: `${OUT}/turnover-single-company-after.png`,
    });
    await browser.close();
  } finally {
    server.kill("SIGTERM");
  }

  await sleep(2000);
  const serverMulti = await startServer(true);
  try {
    const multiId = "assessment-turnover02";
    const { bookUrl } = await seed(multiId, { booked: true, multiCompany: true });
    const browser = await chromium.launch({ channel: "chrome" });
    const page = await browser.newPage({ viewport: { width: 900, height: 1200 } });
    await page.goto(resolveBookUrl(bookUrl), { waitUntil: "networkidle" });
    await page.waitForSelector("text=A few more questions for your call");
    await page.getByLabel("Alpha Holdings LLC").fill("2");
    await page.getByLabel("Beta Services Inc").fill("1");
    await page.getByText(/About 10\.0% turnover/).waitFor();
    await page.locator('[data-intake-field="turnoverLeavers"]').screenshot({
      path: `${OUT}/turnover-multi-company-after.png`,
    });
    await browser.close();
  } finally {
    serverMulti.kill("SIGTERM");
  }
}

main().catch(async (error) => {
  console.error(error);
  await writeFile(ERROR_LOG, String(error));
  process.exit(1);
});