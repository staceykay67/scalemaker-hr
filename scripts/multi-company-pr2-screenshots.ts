import { spawn, type ChildProcess } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { setTimeout as sleep } from "node:timers/promises";
import { chromium, type Page } from "playwright";
import { SCORED_QUESTIONS } from "../src/lib/assessment-data";
import { emptySharing } from "../src/lib/multi-company-data";

const PORT = Number(process.env.SCREENSHOT_PORT || 43132);
const BASE = `http://127.0.0.1:${PORT}`;
const OUT = "/opt/cursor/artifacts";
const PROGRESS_KEY = "smhr-assessment-progress-v2";
const RESULTS_KEY = "smhr-assessment-results-v1";

function fillLikert(value: string): Record<string, string> {
  const likert: Record<string, string> = {};
  for (const question of SCORED_QUESTIONS) {
    likert[question.id] = value;
  }
  return likert;
}

function multiCompanies() {
  return {
    runsMultipleCompanies: "yes" as const,
    companies: [
      {
        companyIndex: 0,
        name: "Northwind Services LLC",
        industry: "Construction or trades",
        fullTime: "42",
        partTime: "6",
        states: "Arizona",
        locations: "Two",
      },
      {
        companyIndex: 1,
        name: "Northwind Holdings LLC",
        industry: "Professional services",
        fullTime: "8",
        partTime: "2",
        states: "Arizona",
        locations: "One",
      },
    ],
    sharing: {
      ...emptySharing(),
      sharedDecisions: "yes" as const,
      sharedHr: "yes" as const,
      handbookByCompany: { "0": "yes", "1": "no" },
      payrollByCompany: { "0": "yes", "1": "yes" },
    },
    tooManyCompanies: false,
    groupId: "screenshot-group-fake",
  };
}

async function startServer(multiOn: boolean): Promise<ChildProcess> {
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    NODE_ENV: "development",
    CONSULT_STORE: "memory",
    NEXT_PUBLIC_MULTI_COMPANY: multiOn ? "1" : "0",
  };
  const server = spawn("npx", ["next", "dev", "--turbopack", "--port", String(PORT)], {
    cwd: process.cwd(),
    env,
    stdio: "ignore",
  });
  for (let i = 0; i < 90; i += 1) {
    try {
      const response = await fetch(`${BASE}/assessment`);
      if (response.ok) return server;
    } catch {
      // still booting
    }
    await sleep(1000);
  }
  throw new Error("Dev server did not start.");
}

async function seedAssessment(page: Page, record: Record<string, unknown>, width: number, height: number) {
  await page.setViewportSize({ width, height });
  await page.goto(`${BASE}/assessment`);
  await page.evaluate(
    ([progressKey, value]) => {
      window.localStorage.setItem(progressKey, value);
    },
    [PROGRESS_KEY, JSON.stringify(record)] as const
  );
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForSelector("h1");
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const serverOn = await startServer(true);
  const browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage();

  const statementsRecord = {
    step: 1,
    aboutPhase: "groupProfile",
    multiCompany: multiCompanies(),
    profile: { role: "Owner/Founder", growth: "Unsure", hrOwner: "Owner or founder" },
    likert: {},
    likertByCompany: {
      "0": fillLikert("agree"),
      "1": fillLikert("neither"),
    },
    risks: [],
    risksByCompany: {},
    impact: {},
    contact: {
      firstName: "Pat",
      lastName: "Example",
      businessName: "Northwind Group",
      email: "pat@example.com",
      phone: "",
      issue: "",
      schedule: "",
    },
    outcomes: [],
    outcomeOther: "",
    timeline: "",
    interest: "",
    hrisInterest: false,
    completedAt: null,
    prioritiesSubmittedAt: null,
    prioritiesFingerprint: null,
    submissionId: null,
    systems: null,
    systemsSubmittedAt: null,
    systemsFingerprint: null,
    systemsDismissed: false,
    resultsEmailStatus: "idle",
    resultsEmailAttempts: 0,
  };

  try {
    await seedAssessment(page, statementsRecord, 1280, 1100);
    await page.getByText("Same for all in this area", { exact: false }).first().waitFor({
      timeout: 20_000,
    });
    await page.screenshot({
      path: `${OUT}/multi-company-pr2-statements-desktop.png`,
      fullPage: true,
    });

    await seedAssessment(page, statementsRecord, 390, 1200);
    await page.getByText("Northwind Holdings LLC", { exact: false }).first().waitFor({
      timeout: 20_000,
    });
    await page.screenshot({
      path: `${OUT}/multi-company-pr2-statements-mobile.png`,
      fullPage: true,
    });

    const resultsRecord = {
      ...statementsRecord,
      step: 5,
      aboutPhase: "groupProfile",
      completedAt: new Date().toISOString(),
      submissionId: "fake-submission-pr2",
      impact: { growthConstraint: "Somewhat", workload: "Somewhat" },
      risksByCompany: { "0": ["none"], "1": ["turnover"] },
      likertByCompany: {
        "0": fillLikert("strongly_agree"),
        "1": fillLikert("disagree"),
      },
    };

    await page.setViewportSize({ width: 1280, height: 1100 });
    await page.goto(`${BASE}/assessment/results`);
    await page.evaluate(
      ([resultsKey, value]) => {
        window.localStorage.setItem(resultsKey, value);
      },
      [RESULTS_KEY, JSON.stringify(resultsRecord)] as const
    );
    await page.reload({ waitUntil: "networkidle" });
    await page.getByText("Scorecard by company", { exact: false }).waitFor({ timeout: 20_000 });
    await page.screenshot({
      path: `${OUT}/multi-company-pr2-scorecard.png`,
      fullPage: true,
    });
  } finally {
    await browser.close();
    serverOn.kill("SIGTERM");
  }

  const serverOff = await startServer(false);
  const browserOff = await chromium.launch({ channel: "chrome" });
  const pageOff = await browserOff.newPage();
  try {
    await seedAssessment(
      pageOff,
      {
        step: 1,
        aboutPhase: "profile",
        multiCompany: {
          runsMultipleCompanies: "",
          companies: [],
          sharing: emptySharing(),
          tooManyCompanies: false,
          groupId: null,
        },
        profile: {
          role: "Owner/Founder",
          employees: "10 to 24",
          locations: "One",
          states: "Arizona",
          growth: "Unsure",
          hrOwner: "Owner or founder",
        },
        likert: fillLikert("agree"),
        likertByCompany: {},
        risks: [],
        risksByCompany: {},
        impact: {},
        contact: {
          firstName: "",
          lastName: "",
          businessName: "",
          email: "",
          phone: "",
          issue: "",
          schedule: "",
        },
        outcomes: [],
        outcomeOther: "",
        timeline: "",
        interest: "",
        hrisInterest: false,
        completedAt: null,
        prioritiesSubmittedAt: null,
        prioritiesFingerprint: null,
        submissionId: null,
        systems: null,
        systemsSubmittedAt: null,
        systemsFingerprint: null,
        systemsDismissed: false,
        resultsEmailStatus: "idle",
        resultsEmailAttempts: 0,
      },
      1280,
      900
    );
    await pageOff.getByText("Strongly agree", { exact: false }).first().waitFor({ timeout: 15_000 });
    await pageOff.screenshot({
      path: `${OUT}/multi-company-pr2-flag-off-single-company.png`,
      fullPage: true,
    });
  } finally {
    await browserOff.close();
    serverOff.kill("SIGTERM");
  }

  console.log(`Wrote PR2 screenshots under ${OUT}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});