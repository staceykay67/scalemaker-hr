import { spawn, type ChildProcess } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { setTimeout as sleep } from "node:timers/promises";
import { chromium, type Page } from "playwright";
import { emptySharing } from "../src/lib/multi-company-data";

const PORT = Number(process.env.SCREENSHOT_PORT || 43131);
const BASE = `http://127.0.0.1:${PORT}`;
const OUT = "/opt/cursor/artifacts";
const PROGRESS_KEY = "scalemaker_assessment_draft_v1";

function baseRecord(overrides: Record<string, unknown> = {}) {
  return {
    step: 0,
    aboutPhase: "opening",
    multiCompany: {
      runsMultipleCompanies: "",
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
          industry: "Construction or trades",
          fullTime: "8",
          partTime: "2",
          states: "Arizona",
          locations: "One",
        },
      ],
      sharing: {
        ...emptySharing(),
        sharedDecisions: "yes",
        sharedHr: "yes",
        handbookByCompany: { "0": "yes", "1": "yes" },
        payrollByCompany: { "0": "yes", "1": "yes" },
      },
      tooManyCompanies: false,
      groupId: null,
    },
    profile: { role: "Owner/Founder", growth: "Unsure", hrOwner: "Owner or founder" },
    likert: {},
    risks: [],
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
    ...overrides,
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
      // starting
    }
    await sleep(1000);
  }
  throw new Error("Dev server did not start.");
}

async function seedAndShot(
  page: Page,
  file: string,
  record: Record<string, unknown>,
  width = 1280,
  height = 900
) {
  await page.setViewportSize({ width, height });
  await page.goto(`${BASE}/assessment`);
  await page.evaluate(
    ([key, value]) => {
      window.localStorage.setItem(key, value);
    },
    [PROGRESS_KEY, JSON.stringify(record)] as const
  );
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForSelector("h1");
  const phase = String(record.aboutPhase ?? "");
  if (phase === "sharing") {
    await page.getByText("same employee handbook", { exact: false }).first().waitFor({ timeout: 15_000 });
  } else if (phase === "companies") {
    await page.getByText("Add another company", { exact: false }).waitFor({ timeout: 15_000 });
  } else if (phase === "opening") {
    await page.getByText("more than one company", { exact: false }).waitFor({ timeout: 15_000 });
  }
  await page.screenshot({ path: `${OUT}/${file}`, fullPage: true });
}

async function main() {
  await mkdir(OUT, { recursive: true });
  let server = await startServer(true);
  const browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage();

  try {
    await seedAndShot(
      page,
      "multi-company-a-opening-question.png",
      baseRecord({ aboutPhase: "opening", multiCompany: { ...baseRecord().multiCompany, runsMultipleCompanies: "" } })
    );

    await seedAndShot(
      page,
      "multi-company-b-company-list-two.png",
      baseRecord({ aboutPhase: "companies", multiCompany: { ...baseRecord().multiCompany, runsMultipleCompanies: "yes" } })
    );
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByText("same employee handbook", { exact: false }).first().waitFor({ timeout: 15_000 });
    await page.screenshot({ path: `${OUT}/multi-company-c-sharing-questions.png`, fullPage: true });

    await seedAndShot(
      page,
      "multi-company-d-five-plus-lets-talk.png",
      baseRecord({
        aboutPhase: "letsTalk",
        multiCompany: {
          ...baseRecord().multiCompany,
          runsMultipleCompanies: "yes",
          tooManyCompanies: true,
        },
      })
    );

    await seedAndShot(
      page,
      "multi-company-e-company-list-mobile.png",
      baseRecord({ aboutPhase: "companies", multiCompany: { ...baseRecord().multiCompany, runsMultipleCompanies: "yes" } }),
      390,
      844
    );
  } finally {
    await browser.close();
    server.kill("SIGTERM");
  }

  server = await startServer(false);
  const browserOff = await chromium.launch({ channel: "chrome" });
  const pageOff = await browserOff.newPage();
  try {
    await seedAndShot(
      pageOff,
      "multi-company-f-flag-off-profile-start.png",
      baseRecord({
        aboutPhase: "profile",
        profile: {
          role: "",
          employees: "",
          locations: "",
          states: "",
          growth: "",
          hrOwner: "",
        },
      })
    );
  } finally {
    await browserOff.close();
    server.kill("SIGTERM");
  }

  console.log(`Wrote multi-company screenshots under ${OUT}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});