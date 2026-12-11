import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "playwright";
import { sampleIntake } from "../src/lib/consult-intake";
import { businessProfileEmailSubject, consultIntakeMessage } from "../src/lib/consult-notify";

const OUT = "/opt/cursor/artifacts";

function formspreeBeforeHtml(): string {
  const fields: Array<[string, string]> = [
    ["formType", "business-profile"],
    ["_subject", "Plan B Business Profile a49b0c58"],
    ["email", "alex@sampleco.example"],
    ["_replyto", "alex@sampleco.example"],
    ["assessmentId", "a49b0c58"],
    [
      "message",
      `Plan B Business Profile
Assessment ID: a49b0c58
Customer email: alex@sampleco.example
Stripe session: cs_test_sample

Category scores:
HR Foundation and Compliance: 72%

HR tools map:
Systems Score: 68: Getting by

Legal name: Sample Co
...`,
    ],
  ];
  const rows = fields
    .map(
      ([key, value]) =>
        `<tr><th style="text-align:left;padding:8px;border:1px solid #ccc;vertical-align:top;width:160px;">${key}</th><td style="padding:8px;border:1px solid #ccc;white-space:pre-wrap;font-family:Georgia,serif;">${value.replace(/</g, "&lt;")}</td></tr>`
    )
    .join("");
  return `<!DOCTYPE html><html><body style="font-family:system-ui;padding:24px;max-width:720px;">
<h1 style="font-size:20px;">Formspree notification (before)</h1>
<p style="color:#555;font-size:14px;">Formspree formats its own email to Stacey; this page lists the payload fields we posted.</p>
<table style="border-collapse:collapse;width:100%;font-size:14px;">${rows}</table>
</body></html>`;
}

async function screenshotHtml(path: string, html: string, fullPage = false) {
  const browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage({ viewport: { width: 900, height: 1100 } });
  await page.setContent(html, { waitUntil: "networkidle" });
  await page.screenshot({ path, fullPage });
  await browser.close();
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const beforePath = `${OUT}/business-profile-email-formspree-before.html`;
  await writeFile(beforePath, formspreeBeforeHtml());

  const intake = sampleIntake({
    legalName: "Sample Co",
    industry: "Professional services",
    headcountFullTime: "18",
  });

  const initial = consultIntakeMessage({
    assessmentId: "a49b0c58",
    email: "alex@sampleco.example",
    stripeSessionId: "cs_test_sample",
    answers: intake,
    scoresText: "HR Foundation and Compliance: 72%\nLeadership and Management: 65%",
    systemsText: "Systems Score: 68: Getting by\nDo you use an HRIS/HCM?: BambooHR",
    prioritiesText: "Outcomes: Reduce turnover\nTimeline: Within 3 months",
    draftNote: "A plan draft was emailed to Stacey only.",
    subjectOverride: businessProfileEmailSubject("a49b0c58", "Sample Co", false),
  });

  const updated = consultIntakeMessage({
    assessmentId: "a49b0c58",
    email: "alex@sampleco.example",
    stripeSessionId: "cs_test_sample",
    answers: sampleIntake({ legalName: "Sample Co", headcountFullTime: "22" }),
    scoresText: "HR Foundation and Compliance: 72%\nLeadership and Management: 65%",
    systemsText: "Systems Score: 68: Getting by\nDo you use an HRIS/HCM?: BambooHR",
    prioritiesText: "Outcomes: Reduce turnover\nTimeline: Within 3 months",
    draftNote: "Updated after booking. A plan draft was emailed to Stacey only.",
    subjectOverride: businessProfileEmailSubject("a49b0c58", "Sample Co", true),
  });

  await screenshotHtml(`${OUT}/business-profile-email-formspree-before.png`, formspreeBeforeHtml());
  await screenshotHtml(`${OUT}/business-profile-email-resend-after.png`, initial.html, true);
  await screenshotHtml(`${OUT}/business-profile-email-resend-updated.png`, updated.html, true);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});