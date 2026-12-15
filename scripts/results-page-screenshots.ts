import { spawn } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { setTimeout as sleep } from "node:timers/promises";
import { chromium } from "playwright";
import { OUTCOME_OPTIONS } from "../src/lib/assessment-data";
import { emptySystemsAnswers } from "../src/lib/systems-data";

const PORT = Number(process.env.SCREENSHOT_PORT || 43130);
const BASE = `http://127.0.0.1:${PORT}`;
const OUT = "/opt/cursor/artifacts";
const RESULTS_KEY = "smhr-assessment-results-v1";

async function startServer() {
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    NODE_ENV: "development",
    SYSTEMS_MAP_ENABLED: "true",
    CONSULT_STORE: "memory",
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

function seedRecord() {
  const likert: Record<string, string> = {};
  for (let n = 7; n <= 24; n += 1) likert[`q${n}`] = "agree";
  const systems = emptySystemsAnswers();
  systems.tools.hris = ["BambooHR"];
  systems.tools.payroll = ["Included with HRIS/HCM"];
  systems.monthlySpend = "Under $250";
  systems.adminWho = "Office or operations manager";
  systems.backup = "Yes";
  systems.frustrations = ["Hard to use"];
  systems.hirePlaces = "1";
  systems.sharing = "Yes, mostly";
  systems.i9 = "In an HR or payroll system";
  return {
    step: 0,
    profile: { employees: "25-50" },
    likert,
    risks: [],
    impact: {},
    contact: {
      firstName: "Alex",
      lastName: "Sample",
      businessName: "Sample Co",
      email: "alex@sampleco.example",
      phone: "",
      issue: "",
      schedule: "",
    },
    outcomes: [OUTCOME_OPTIONS[0] ?? "Reduce turnover"],
    outcomeOther: "",
    timeline: "Within 3 months",
    interest: "consulting",
    hrisInterest: false,
    completedAt: new Date().toISOString(),
    prioritiesSubmittedAt: new Date().toISOString(),
    prioritiesFingerprint: "screenshot",
    submissionId: "a49b0c58-screenshot",
    systems,
    systemsSubmittedAt: new Date().toISOString(),
    systemsFingerprint: JSON.stringify(systems),
    systemsDismissed: false,
    resultsEmailStatus: "idle",
    resultsEmailAttempts: 0,
  };
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const server = await startServer();
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 1400 } });
    await page.goto(`${BASE}/assessment/results`, { waitUntil: "networkidle" });
    await page.evaluate(
      ([key, record]) => {
        window.localStorage.setItem(key, JSON.stringify(record));
      },
      [RESULTS_KEY, seedRecord()] as const
    );
    await page.reload({ waitUntil: "networkidle" });
    await page.getByText("Tell us what matters most").first().waitFor({ timeout: 20000 });
    await page.getByText("Thank you. We received your priorities.").waitFor({ timeout: 20000 });
    await page.screenshot({
      path: `${OUT}/results-after-systems-and-priorities.png`,
      fullPage: true,
    });
  } finally {
    await browser.close();
    server.kill("SIGTERM");
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});