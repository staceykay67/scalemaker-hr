import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { setTimeout as sleep } from "node:timers/promises";
import { chromium } from "playwright";
import { SCORED_QUESTIONS } from "../src/lib/assessment-data";
import { renderProspectResultsEmail } from "../src/lib/results-email";
import { scoreAssessment } from "../src/lib/scoring";
import { issueAssessmentResumeToken } from "../src/lib/assessment-resume-token";
import { emptyRecord } from "../src/lib/storage";

const PORT = Number(process.env.SCREENSHOT_PORT || 43130);
const BASE = `http://127.0.0.1:${PORT}`;
const OUT = "/opt/cursor/artifacts";

function likertMostlyUnsure() {
  const likert: Record<string, string> = {};
  for (const question of SCORED_QUESTIONS) {
    likert[question.id] = question.id.endsWith("7") || question.id.endsWith("8") ? "unsure" : "agree";
  }
  return likert;
}

async function startServer() {
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    NODE_ENV: "development",
    BOOK_VERIFICATION_SECRET: "screenshot-resume-secret",
    CONSULT_STORE: "memory",
    FORMSPREE_ASSESSMENT_ID: "screenshot-form",
  };
  delete env.DATABASE_URL;
  delete env.RESEND_API_KEY;
  const server = spawn("npx", ["next", "dev", "--turbopack", "--port", String(PORT)], {
    cwd: process.cwd(),
    env,
    stdio: "ignore",
  });
  for (let i = 0; i < 90; i += 1) {
    try {
      const response = await fetch(`${BASE}/assessment`);
      if (response.status < 500) return server;
    } catch {
      // starting
    }
    await sleep(1000);
  }
  throw new Error("Dev server did not start.");
}

async function main() {
  await mkdir(OUT, { recursive: true });
  process.env.BOOK_VERIFICATION_SECRET = "screenshot-resume-secret";
  process.env.CONSULT_STORE = "memory";
  delete process.env.DATABASE_URL;

  const likert = likertMostlyUnsure();
  const submissionId = "screenshot-resume-submission";

  const scores = scoreAssessment(likert, ["turnover"]);
  const email = renderProspectResultsEmail({
    firstName: "Alex",
    scores,
    assessmentId: submissionId,
    origin: BASE,
  });
  await writeFile(`${OUT}/assessment-resume-insufficient-email.html`, email.html);

  const resumeToken = issueAssessmentResumeToken(submissionId)!;
  const resultsRecord = {
    ...emptyRecord(),
    likert: likert as ReturnType<typeof emptyRecord>["likert"],
    risks: ["turnover"],
    contact: {
      ...emptyRecord().contact,
      firstName: "Alex",
      lastName: "Rivera",
      businessName: "Rivera Landscaping",
      email: "alex@example.com",
      schedule: "yes",
    },
    completedAt: new Date().toISOString(),
    submissionId,
    resultsEmailStatus: "sent" as const,
    resultsEmailAttempts: 1,
    resumeToken,
  };

  const server = await startServer();
  const browser = await chromium.launch({ channel: "chrome" });

  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await context.addInitScript((record) => {
      window.localStorage.setItem("smhr-assessment-results-v1", JSON.stringify(record));
    }, resultsRecord);

    const resultsPage = await context.newPage();
    await resultsPage.goto(`${BASE}/assessment/results`, { waitUntil: "networkidle" });
    await resultsPage.getByRole("link", { name: "Update your answers" }).waitFor({ timeout: 20000 });
    await resultsPage.screenshot({ path: `${OUT}/assessment-resume-insufficient-results-button.png` });

    const wizardPage = await context.newPage();
    await wizardPage.route("**/api/assessment/resume**", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          ok: true,
          submissionId,
          likert,
          risks: ["turnover"],
        }),
      });
    });
    await wizardPage.goto(
      `${BASE}/assessment?resume=${encodeURIComponent(resumeToken)}`,
      { waitUntil: "domcontentloaded" }
    );
    await wizardPage.getByText("We loaded your saved answers").waitFor({ timeout: 20000 });
    await wizardPage.screenshot({ path: `${OUT}/assessment-resume-wizard-prefilled.png` });
  } finally {
    await browser.close();
    server.kill("SIGTERM");
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});